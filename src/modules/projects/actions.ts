"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/modules/auth/guards";
import type { ActionState } from "@/modules/courses/actions";
import { assertCanEditCurriculum } from "@/modules/courses/permissions";
import { isActive } from "@/modules/enrollments/access";
import { discardVideoFiles } from "@/modules/videos/discard";
import { rubricFor } from "./rubric";

const text = (label: string, max = 10000) =>
  z.string().trim().min(1, `Fill in the ${label}.`).max(max);

async function parseProject(courseId: string, form: FormData) {
  const course = await db.course.findUniqueOrThrow({ where: { id: courseId } });
  const parsed = z
    .object({
      weekNumber: z.coerce
        .number("Choose a week.")
        .int()
        .min(1, "Choose a week.")
        .max(
          course.durationWeeks,
          `This course has ${course.durationWeeks} weeks.`,
        ),
      title: text("project title", 150),
      description: text("description"),
      objectives: text("learning objectives"),
      instructions: text("instructions"),
      deliverables: text("expected deliverables"),
      submissionRequirements: text("submission requirements"),
      dueAfterDays: z.union([
        z.literal("").transform(() => null),
        z.coerce
          .number("Enter the deadline in days.")
          .int("Use a whole number of days.")
          .min(1, "The deadline must be at least 1 day.")
          .max(730, "That deadline is too far away."),
      ]),
      required: z.boolean(),
      requireVideo: z.boolean(),
    })
    .safeParse({
      ...Object.fromEntries(form),
      required: form.get("required") === "on",
      requireVideo: form.get("requireVideo") === "on",
    });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { dueAfterDays, ...rest } = parsed.data;
  // No deadline typed: the project is due at the end of its week.
  return {
    data: { ...rest, dueAfterDays: dueAfterDays ?? rest.weekNumber * 7 },
  };
}

export async function addProject(
  courseId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await assertCanEditCurriculum(courseId);
  const parsed = await parseProject(courseId, form);
  if (!parsed.data) return { error: parsed.error };
  await db.project.create({ data: { ...parsed.data, courseId } });
  revalidatePath("/", "layout");
  return { message: "Project added." };
}

export async function updateProject(
  id: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const project = await db.project.findUniqueOrThrow({ where: { id } });
  await assertCanEditCurriculum(project.courseId);
  const parsed = await parseProject(project.courseId, form);
  if (!parsed.data) return { error: parsed.error };
  await db.project.update({ where: { id }, data: parsed.data });
  revalidatePath("/", "layout");
  return { message: "Saved." };
}

export async function deleteProject(id: string): Promise<ActionState> {
  const project = await db.project.findUniqueOrThrow({ where: { id } });
  await assertCanEditCurriculum(project.courseId);
  const videos = await db.video.findMany({
    where: { submission: { projectId: id } },
  });
  await db.project.delete({ where: { id } });
  // The submissions are gone; now remove their videos too, from the database and from Mux.
  await db.video.deleteMany({ where: { id: { in: videos.map((v) => v.id) } } });
  await discardVideoFiles(videos);
  revalidatePath("/", "layout");
  return {};
}

export async function submitProject(
  projectId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const user = await requireRole("STUDENT");
  const project = await db.project.findUnique({ where: { id: projectId } });
  if (!project) return { error: "This project no longer exists." };
  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId: user.id, courseId: project.courseId } },
  });
  if (!enrollment || !isActive(enrollment))
    return { error: "You don't have access to this course." };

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
  const existing = await db.projectSubmission.findUnique({
    where: { projectId_userId: { projectId, userId: user.id } },
    include: { video: true },
  });
  const hasVideo = existing?.video?.status === "READY";
  if (project.requireVideo && !hasVideo)
    return {
      error: existing?.video
        ? "Your video isn't ready yet. Wait until it shows as ready, then submit."
        : "This project needs a video presentation. Upload one first.",
    };
  if (!parsed.data.text && !parsed.data.link && !hasVideo)
    return { error: "Describe your work, add a link or upload a video." };

  await db.projectSubmission.upsert({
    where: { projectId_userId: { projectId, userId: user.id } },
    create: { projectId, userId: user.id },
    update: {},
  });
  // Approved work is final. The condition is in the query so a review arriving now isn't overwritten.
  const saved = await db.projectSubmission.updateMany({
    where: { projectId, userId: user.id, status: { not: "PASSED" } },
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
    return { error: "This project has already been approved." };
  revalidatePath("/", "layout");
  return { message: "Submitted. Your instructor will review it." };
}

export async function reviewProject(
  id: string,
  submittedAt: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const submission = await db.projectSubmission.findUniqueOrThrow({
    where: { id },
    include: { project: true },
  });
  await assertCanEditCurriculum(submission.project.courseId);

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

  // Every rubric line gets a mark, between 0 and its maximum.
  const rubric = await rubricFor(submission.project.courseId);
  const marks: {
    criterion: string;
    maxPoints: number;
    points: number;
    comment: string;
    position: number;
  }[] = [];
  for (const [i, line] of rubric.entries()) {
    const raw = String(form.get(`score-${i}`) ?? "").trim();
    const points = Number(raw);
    if (
      raw === "" ||
      !Number.isInteger(points) ||
      points < 0 ||
      points > line.maxPoints
    )
      return {
        error: `Give "${line.name}" a whole number from 0 to ${line.maxPoints}.`,
      };
    marks.push({
      criterion: line.name,
      maxPoints: line.maxPoints,
      points,
      comment: String(form.get(`comment-${i}`) ?? "")
        .trim()
        .slice(0, 1000),
      position: i + 1,
    });
  }
  const max = marks.reduce((n, m) => n + m.maxPoints, 0);
  const scorePercent = Math.round(
    (marks.reduce((n, m) => n + m.points, 0) / max) * 100,
  );

  // Only review the version the instructor actually read.
  const saved = await db.$transaction(async (tx) => {
    const result = await tx.projectSubmission.updateMany({
      where: {
        id,
        submittedAt: new Date(submittedAt),
        handedInAt: { not: null },
      },
      data: { ...parsed.data, scorePercent, gradedAt: new Date() },
    });
    if (result.count === 0) return result;
    await tx.projectScore.deleteMany({ where: { submissionId: id } });
    await tx.projectScore.createMany({
      data: marks.map((m) => ({ ...m, submissionId: id })),
    });
    return result;
  });
  if (saved.count === 0)
    return {
      error: "The student changed this work. Refresh and read it again.",
    };
  revalidatePath("/", "layout");
  return { message: "Review saved." };
}
