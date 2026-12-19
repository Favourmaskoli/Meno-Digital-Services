"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/modules/auth/guards";
import type { ActionState } from "@/modules/courses/actions";
import { assertCanEditCurriculum } from "@/modules/courses/permissions";
import { isActive } from "@/modules/enrollments/access";
import { getProvider } from "@/modules/videos/providers";
import { MuxError } from "@/modules/videos/providers/mux-api";
import { discardVideoFiles } from "@/modules/videos/discard";
import { syncVideo } from "@/modules/videos/sync";

/** The student's own project, only if they have active access and it isn't approved yet. */
async function ownProject(projectId: string) {
  const user = await requireRole("STUDENT");
  const project = await db.project.findUnique({ where: { id: projectId } });
  if (!project) throw new Error("Project not found.");
  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId: user.id, courseId: project.courseId } },
  });
  if (!enrollment || !isActive(enrollment))
    throw new Error("You don't have access to this course.");
  return { user, project };
}

export async function startProjectVideo(
  projectId: string,
): Promise<{ url: string } | { error: string }> {
  const { user, project } = await ownProject(projectId);
  const submission = await db.projectSubmission.upsert({
    where: { projectId_userId: { projectId, userId: user.id } },
    create: { projectId, userId: user.id },
    update: {},
    include: { video: true },
  });
  if (submission.status === "PASSED")
    return { error: "This project has already been approved." };

  const provider = getProvider("MUX");
  const reason = provider.unavailableReason();
  if (reason) return { error: `Video uploads aren't available: ${reason}.` };

  // One video per submission: the old file is deleted, not kept.
  const old = submission.video;
  const video = await db.video.create({
    data: {
      ownerId: user.id,
      provider: "MUX",
      title: `Project video: ${project.title}`,
      position: 1,
      required: false,
    },
  });
  let upload;
  try {
    upload = await provider.createUpload(video);
  } catch (error) {
    await db.video.delete({ where: { id: video.id } });
    console.error("Could not start a project video upload:", error);
    return {
      error:
        error instanceof MuxError
          ? error.friendly
          : "We couldn't start the upload. Try again in a moment.",
    };
  }
  await db.$transaction([
    db.video.update({
      where: { id: video.id },
      data: { status: "UPLOADING", providerData: upload.data as object },
    }),
    db.projectSubmission.update({
      where: { id: submission.id },
      data: {
        videoId: video.id,
        ...(submission.handedInAt && submission.status === "SUBMITTED"
          ? // A changed video is a changed version, so a review of the old one won't save.
            { submittedAt: new Date(), gradedAt: null }
          : {}),
      },
    }),
  ]);
  if (old) {
    await db.video.delete({ where: { id: old.id } });
    await discardVideoFiles([old]);
  }
  revalidatePath("/", "layout");
  return { url: upload.uploadUrl };
}

export async function refreshProjectVideo(
  projectId: string,
): Promise<ActionState> {
  const { user } = await ownProject(projectId);
  const submission = await db.projectSubmission.findUnique({
    where: { projectId_userId: { projectId, userId: user.id } },
  });
  if (!submission?.videoId) return {};
  try {
    await syncVideo(submission.videoId);
  } catch (error) {
    console.error("Could not check a project video:", error);
    return {
      error:
        error instanceof MuxError
          ? error.friendly
          : "We couldn't reach the video host. Try again in a moment.",
    };
  }
  revalidatePath("/", "layout");
  return {};
}

export async function removeProjectVideo(
  projectId: string,
): Promise<ActionState> {
  const { user, project } = await ownProject(projectId);
  const submission = await db.projectSubmission.findUnique({
    where: { projectId_userId: { projectId, userId: user.id } },
    include: { video: true },
  });
  if (!submission?.video) return {};
  if (submission.status === "PASSED")
    return { error: "This project has already been approved." };
  if (project.requireVideo && submission.handedInAt)
    return {
      error: "This project needs a video. Upload a new one to replace it.",
    };
  const video = submission.video;
  await db.video.delete({ where: { id: video.id } });
  await discardVideoFiles([video]);
  if (submission.handedInAt && submission.status === "SUBMITTED")
    await db.projectSubmission.update({
      where: { id: submission.id },
      data: { submittedAt: new Date() },
    });
  revalidatePath("/", "layout");
  return {};
}

const rubricSchema = z
  .array(
    z.object({
      name: z.string().trim().min(1).max(80),
      description: z.string().trim().max(300),
      maxPoints: z.number().int().min(1).max(100),
    }),
  )
  .min(1, "Add at least one scoring line.")
  .max(10, "Use ten lines or fewer.");

export async function saveRubric(
  courseId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await assertCanEditCurriculum(courseId);
  const lines = [];
  for (let i = 0; i < 10; i++) {
    const name = String(form.get(`name-${i}`) ?? "").trim();
    if (!name) continue;
    const points = String(form.get(`points-${i}`) ?? "").trim();
    lines.push({
      name,
      description: String(form.get(`description-${i}`) ?? ""),
      maxPoints: points === "" ? NaN : Number(points),
    });
  }
  const parsed = rubricSchema.safeParse(lines);
  if (!parsed.success)
    return {
      error: lines.some((l) => !Number.isInteger(l.maxPoints))
        ? "Give every line a whole number of points."
        : parsed.error.issues[0].message,
    };
  const total = parsed.data.reduce((n, l) => n + l.maxPoints, 0);
  if (total !== 100)
    return { error: `The points must add up to 100. They add up to ${total}.` };
  await db.$transaction([
    db.rubricCriterion.deleteMany({ where: { courseId } }),
    db.rubricCriterion.createMany({
      data: parsed.data.map((l, i) => ({ ...l, courseId, position: i + 1 })),
    }),
  ]);
  revalidatePath("/", "layout");
  return { message: "Rubric saved. It applies to reviews from now on." };
}

export async function resetRubric(courseId: string): Promise<ActionState> {
  await assertCanEditCurriculum(courseId);
  await db.rubricCriterion.deleteMany({ where: { courseId } });
  revalidatePath("/", "layout");
  return {};
}
