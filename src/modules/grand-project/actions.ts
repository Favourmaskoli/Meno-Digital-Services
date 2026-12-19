"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/modules/auth/guards";
import type { ActionState } from "@/modules/courses/actions";
import { assertCanEditCurriculum } from "@/modules/courses/permissions";
import { isActive } from "@/modules/enrollments/access";
import { discardVideoFiles } from "@/modules/videos/discard";
import { getProvider } from "@/modules/videos/providers";
import { MuxError } from "@/modules/videos/providers/mux-api";
import { syncVideo } from "@/modules/videos/sync";

const text = (label: string, max = 10000) =>
  z.string().trim().min(1, `Fill in the ${label}.`).max(max);

export async function saveGrandProject(
  courseId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await assertCanEditCurriculum(courseId);
  const course = await db.course.findUniqueOrThrow({ where: { id: courseId } });
  const parsed = z
    .object({
      title: text("title", 150),
      description: text("description"),
      objectives: text("learning objectives"),
      instructions: text("instructions"),
      deliverables: text("expected deliverables"),
      submissionRequirements: text("submission requirements"),
      requireVideo: z.boolean(),
      dueAfterDays: z.union([
        z.literal("").transform(() => null),
        z.coerce
          .number("Enter the deadline in days.")
          .int("Use a whole number of days.")
          .min(1, "The deadline must be at least 1 day.")
          .max(1095, "That deadline is too far away."),
      ]),
    })
    .safeParse({
      ...Object.fromEntries(form),
      requireVideo: form.get("requireVideo") === "on",
    });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { dueAfterDays, ...rest } = parsed.data;
  const data = {
    ...rest,
    // No deadline typed: two weeks after the course's last week.
    dueAfterDays: dueAfterDays ?? (course.durationWeeks + 2) * 7,
  };
  await db.grandProject.upsert({
    where: { courseId },
    create: { ...data, courseId },
    update: data,
  });
  revalidatePath("/", "layout");
  return { message: "Grand Project saved." };
}

export async function deleteGrandProject(
  courseId: string,
): Promise<ActionState> {
  await assertCanEditCurriculum(courseId);
  const course = await db.course.findUniqueOrThrow({ where: { id: courseId } });
  if (course.requireGrandProject)
    return {
      error:
        "Turn off the Grand Project requirement on the course settings first.",
    };
  const videos = await db.video.findMany({
    where: { grandSubmission: { grandProject: { courseId } } },
  });
  await db.grandProject.deleteMany({ where: { courseId } });
  await db.video.deleteMany({ where: { id: { in: videos.map((v) => v.id) } } });
  await discardVideoFiles(videos);
  revalidatePath("/", "layout");
  return {};
}

/** The student's own Grand Project, only with active access. */
async function ownGrandProject(grandProjectId: string) {
  const user = await requireRole("STUDENT");
  const project = await db.grandProject.findUnique({
    where: { id: grandProjectId },
  });
  if (!project) throw new Error("Grand Project not found.");
  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId: user.id, courseId: project.courseId } },
  });
  if (!enrollment || !isActive(enrollment))
    throw new Error("You don't have access to this course.");
  return { user, project };
}

export async function submitGrandProject(
  grandProjectId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { user, project } = await ownGrandProject(grandProjectId);
  const parsed = z
    .object({
      text: z
        .string()
        .trim()
        .max(20000, "That's too long. Put the full work in a link instead."),
      link: z.union([
        z.literal(""),
        z
          .url({
            protocol: /^https?$/,
            error: "Enter a full link, starting with https://",
          })
          .max(2000),
      ]),
    })
    .safeParse({
      text: form.get("text") ?? "",
      link: String(form.get("link") ?? "").trim(),
    });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const existing = await db.grandProjectSubmission.findUnique({
    where: {
      grandProjectId_userId: { grandProjectId, userId: user.id },
    },
    include: { video: true },
  });
  const hasVideo = existing?.video?.status === "READY";
  if (project.requireVideo && !hasVideo)
    return {
      error: existing?.video
        ? "Your video isn't ready yet. Wait until it shows as ready, then submit."
        : "The Grand Project needs a video presentation. Upload one first.",
    };
  if (!parsed.data.text && !parsed.data.link && !hasVideo)
    return { error: "Describe your work, add a link or upload a video." };

  await db.grandProjectSubmission.upsert({
    where: { grandProjectId_userId: { grandProjectId, userId: user.id } },
    create: { grandProjectId, userId: user.id },
    update: {},
  });
  // Approved work is final. The condition is in the query so a review arriving now isn't overwritten.
  const saved = await db.grandProjectSubmission.updateMany({
    where: { grandProjectId, userId: user.id, status: { not: "PASSED" } },
    data: {
      ...parsed.data,
      status: "SUBMITTED",
      submittedAt: new Date(),
      handedInAt: new Date(),
      attempts: { increment: 1 },
      gradedAt: null,
    },
  });
  if (saved.count === 0)
    return { error: "Your Grand Project has already been approved." };
  revalidatePath("/", "layout");
  return { message: "Submitted. Your instructors will review it." };
}

export async function reviewGrandProject(
  id: string,
  submittedAt: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const submission = await db.grandProjectSubmission.findUniqueOrThrow({
    where: { id },
    include: { grandProject: true },
  });
  await assertCanEditCurriculum(submission.grandProject.courseId);
  const parsed = z
    .object({
      status: z.enum(["PASSED", "NEEDS_WORK"], {
        error: "Choose approve or request revisions.",
      }),
      feedback: z.string().trim().max(5000),
    })
    .safeParse({
      status: form.get("status"),
      feedback: form.get("feedback") ?? "",
    });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data.status === "NEEDS_WORK" && !parsed.data.feedback)
    return { error: "Tell the student what to revise." };

  const saved = await db.grandProjectSubmission.updateMany({
    where: {
      id,
      submittedAt: new Date(submittedAt),
      handedInAt: { not: null },
    },
    data: { ...parsed.data, gradedAt: new Date() },
  });
  if (saved.count === 0)
    return {
      error: "The student changed this work. Refresh and read it again.",
    };
  revalidatePath("/", "layout");
  return { message: "Review saved." };
}

// ---- the student's presentation video (same Mux flow as weekly projects)

export async function startGrandVideo(
  grandProjectId: string,
): Promise<{ url: string } | { error: string }> {
  const { user, project } = await ownGrandProject(grandProjectId);
  const submission = await db.grandProjectSubmission.upsert({
    where: { grandProjectId_userId: { grandProjectId, userId: user.id } },
    create: { grandProjectId, userId: user.id },
    update: {},
    include: { video: true },
  });
  if (submission.status === "PASSED")
    return { error: "Your Grand Project has already been approved." };
  const provider = getProvider("MUX");
  const reason = provider.unavailableReason();
  if (reason) return { error: `Video uploads aren't available: ${reason}.` };

  const old = submission.video;
  const video = await db.video.create({
    data: {
      ownerId: user.id,
      provider: "MUX",
      title: `Grand Project video: ${project.title}`,
      position: 1,
      required: false,
    },
  });
  let upload;
  try {
    upload = await provider.createUpload(video);
  } catch (error) {
    await db.video.delete({ where: { id: video.id } });
    console.error("Could not start a Grand Project video upload:", error);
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
    db.grandProjectSubmission.update({
      where: { id: submission.id },
      data: {
        videoId: video.id,
        ...(submission.handedInAt && submission.status === "SUBMITTED"
          ? { submittedAt: new Date(), gradedAt: null }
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

export async function refreshGrandVideo(
  grandProjectId: string,
): Promise<ActionState> {
  const { user } = await ownGrandProject(grandProjectId);
  const submission = await db.grandProjectSubmission.findUnique({
    where: { grandProjectId_userId: { grandProjectId, userId: user.id } },
  });
  if (!submission?.videoId) return {};
  try {
    await syncVideo(submission.videoId);
  } catch (error) {
    console.error("Could not check a Grand Project video:", error);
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

export async function removeGrandVideo(
  grandProjectId: string,
): Promise<ActionState> {
  const { user, project } = await ownGrandProject(grandProjectId);
  const submission = await db.grandProjectSubmission.findUnique({
    where: { grandProjectId_userId: { grandProjectId, userId: user.id } },
    include: { video: true },
  });
  if (!submission?.video) return {};
  if (submission.status === "PASSED")
    return { error: "Your Grand Project has already been approved." };
  if (project.requireVideo && submission.handedInAt)
    return {
      error: "The Grand Project needs a video. Upload a new one to replace it.",
    };
  const video = submission.video;
  await db.video.delete({ where: { id: video.id } });
  await discardVideoFiles([video]);
  if (submission.handedInAt && submission.status === "SUBMITTED")
    await db.grandProjectSubmission.update({
      where: { id: submission.id },
      data: { submittedAt: new Date() },
    });
  revalidatePath("/", "layout");
  return {};
}
