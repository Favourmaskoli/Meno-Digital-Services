"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/modules/auth/guards";
import type { ActionState } from "@/modules/courses/actions";
import { assertCanEditCurriculum } from "@/modules/courses/permissions";
import { isActive } from "@/modules/enrollments/access";
import { fingerprint } from "./queries";

function parseQuestion(form: FormData) {
  const options = String(form.get("options") ?? "")
    .split("\n")
    .map((o) => o.trim())
    .filter(Boolean);
  const result = z
    .object({
      prompt: z.string().trim().min(3, "Write the question.").max(2000),
      correct: z.coerce
        .number("Enter the number of the correct answer.")
        .int("Enter the number of the correct answer.")
        .min(1, "Enter the number of the correct answer.")
        .max(
          options.length,
          "The correct answer number doesn't match any of your options.",
        ),
    })
    .safeParse({ prompt: form.get("prompt"), correct: form.get("correct") });
  if (options.length < 2)
    return { error: "Add at least two answer options, one per line." };
  if (options.length > 10) return { error: "Use 10 answer options or fewer." };
  if (!result.success) return { error: result.error.issues[0].message };
  return {
    data: {
      prompt: result.data.prompt,
      options,
      correctIndex: result.data.correct - 1,
    },
  };
}

export async function addQuestion(
  courseId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await assertCanEditCurriculum(courseId);
  const parsed = parseQuestion(form);
  if (!parsed.data) return { error: parsed.error };
  await db.question.create({ data: { ...parsed.data, courseId } });
  revalidatePath("/", "layout");
  return { message: "Question added." };
}

export async function updateQuestion(
  id: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const question = await db.question.findUniqueOrThrow({ where: { id } });
  await assertCanEditCurriculum(question.courseId);
  const parsed = parseQuestion(form);
  if (!parsed.data) return { error: parsed.error };
  await db.question.update({ where: { id }, data: parsed.data });
  revalidatePath("/", "layout");
  return { message: "Saved." };
}

export async function deleteQuestion(id: string): Promise<ActionState> {
  const question = await db.question.findUniqueOrThrow({ where: { id } });
  await assertCanEditCurriculum(question.courseId);
  await db.question.delete({ where: { id } });
  revalidatePath("/", "layout");
  return {};
}

export async function updateAssessmentSettings(
  courseId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireRole("ADMIN");
  const result = z
    .object({
      passMark: z.coerce.number().int().min(1).max(100),
      maxAttempts: z.coerce.number().int().min(1).max(100),
    })
    .safeParse(Object.fromEntries(form));
  if (!result.success)
    return {
      error: "Use whole numbers: pass mark 1 to 100, attempts 1 or more.",
    };
  await db.course.update({ where: { id: courseId }, data: result.data });
  revalidatePath("/", "layout");
  return { message: "Saved." };
}

export async function grantAttempt(enrollmentId: string): Promise<ActionState> {
  await requireRole("ADMIN");
  await db.enrollment.update({
    where: { id: enrollmentId },
    data: { extraAttempts: { increment: 1 } },
  });
  revalidatePath("/", "layout");
  return {};
}

export async function submitAssessment(
  courseId: string,
  version: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const user = await requireRole("STUDENT");

  const result = await db.$transaction(async (tx) => {
    // Lock the enrollment, so several submissions sent at once can't get past the attempt limit.
    await tx.$queryRaw`SELECT 1 FROM "enrollment" WHERE "userId" = ${user.id} AND "courseId" = ${courseId} FOR UPDATE`;
    const enrollment = await tx.enrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId } },
      include: { course: true },
    });
    if (!enrollment || !isActive(enrollment))
      return { error: "You don't have access to this course." };

    const attempts = await tx.attempt.findMany({
      where: { userId: user.id, courseId },
    });
    if (attempts.some((a) => a.passed))
      return { error: "You've already passed this assessment." };
    if (
      attempts.length >=
      enrollment.course.maxAttempts + enrollment.extraAttempts
    ) {
      return { error: "You've used all your attempts." };
    }

    const questions = await tx.question.findMany({
      where: { courseId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    if (questions.length === 0)
      return { error: "This assessment isn't ready yet." };
    if (fingerprint(questions) !== version) {
      return {
        error:
          "The questions were updated. Refresh the page. No attempt was used.",
      };
    }

    let correct = 0;
    for (const q of questions) {
      const raw = form.get(`q:${q.id}`);
      const answer =
        typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : -1;
      if (answer < 0 || answer >= q.options.length) {
        return {
          error:
            "Answer every question before you submit. No attempt was used.",
        };
      }
      if (answer === q.correctIndex) correct++;
    }

    await tx.attempt.create({
      data: {
        userId: user.id,
        courseId,
        scorePercent: Math.floor((correct * 100) / questions.length),
        passed: correct * 100 >= enrollment.course.passMark * questions.length,
      },
    });
    return {};
  });

  if (!("error" in result)) revalidatePath("/", "layout");
  return result;
}
