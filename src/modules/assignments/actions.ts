"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/modules/auth/guards";
import type { ActionState } from "@/modules/courses/actions";
import { assertCanEditCurriculum } from "@/modules/courses/permissions";
import { isActive } from "@/modules/enrollments/access";

function parseAssignment(form: FormData) {
  return z
    .object({
      title: z.string().trim().min(1, "Enter a title.").max(150),
      instructions: z
        .string()
        .trim()
        .min(1, "Tell students what to do.")
        .max(10000),
      required: z.boolean(),
    })
    .safeParse({
      title: form.get("title"),
      instructions: form.get("instructions"),
      required: form.get("required") === "on",
    });
}

export async function addAssignment(
  courseId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await assertCanEditCurriculum(courseId);
  const parsed = parseAssignment(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await db.assignment.create({ data: { ...parsed.data, courseId } });
  revalidatePath("/", "layout");
  return { message: "Assignment added." };
}

export async function updateAssignment(
  id: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const assignment = await db.assignment.findUniqueOrThrow({ where: { id } });
  await assertCanEditCurriculum(assignment.courseId);
  const parsed = parseAssignment(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await db.assignment.update({ where: { id }, data: parsed.data });
  revalidatePath("/", "layout");
  return { message: "Saved." };
}

export async function deleteAssignment(id: string): Promise<ActionState> {
  const assignment = await db.assignment.findUniqueOrThrow({ where: { id } });
  await assertCanEditCurriculum(assignment.courseId);
  await db.assignment.delete({ where: { id } });
  revalidatePath("/", "layout");
  return {};
}

export async function submitAssignment(
  assignmentId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const user = await requireRole("STUDENT");
  const assignment = await db.assignment.findUnique({
    where: { id: assignmentId },
  });
  if (!assignment) return { error: "This assignment no longer exists." };
  const enrollment = await db.enrollment.findUnique({
    where: {
      userId_courseId: { userId: user.id, courseId: assignment.courseId },
    },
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
  if (!parsed.data.text && !parsed.data.link)
    return { error: "Write your answer or add a link." };

  const key = { assignmentId_userId: { assignmentId, userId: user.id } };
  await db.submission.upsert({
    where: key,
    create: { assignmentId, userId: user.id },
    update: {},
  });
  // Passed work is final. The condition is in the query so a grade arriving now isn't overwritten.
  const saved = await db.submission.updateMany({
    where: { assignmentId, userId: user.id, status: { not: "PASSED" } },
    data: {
      ...parsed.data,
      status: "SUBMITTED",
      submittedAt: new Date(),
      gradedAt: null,
    },
  });
  if (saved.count === 0)
    return { error: "This assignment has already been passed." };
  revalidatePath("/", "layout");
  return { message: "Submitted. Your instructor will review it." };
}

export async function gradeSubmission(
  id: string,
  submittedAt: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const submission = await db.submission.findUniqueOrThrow({
    where: { id },
    include: { assignment: true },
  });
  await assertCanEditCurriculum(submission.assignment.courseId);

  const parsed = z
    .object({
      status: z.enum(
        ["PASSED", "NEEDS_WORK"],
        "Choose Passed or Needs more work.",
      ),
      feedback: z.string().trim().max(10000),
    })
    .safeParse({
      status: form.get("status"),
      feedback: form.get("feedback") ?? "",
    });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data.status === "NEEDS_WORK" && !parsed.data.feedback) {
    return { error: "Tell the student what to improve." };
  }

  // Only grade the version the instructor actually read.
  const saved = await db.submission.updateMany({
    where: { id, submittedAt: new Date(submittedAt) },
    data: { ...parsed.data, gradedAt: new Date() },
  });
  if (saved.count === 0)
    return {
      error: "The student changed this work. Refresh and read it again.",
    };
  revalidatePath("/", "layout");
  return { message: "Grade saved." };
}
