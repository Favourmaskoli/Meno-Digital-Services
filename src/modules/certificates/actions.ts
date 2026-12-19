"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/modules/auth/guards";
import { getRequirements } from "@/modules/assessments/queries";
import type { ActionState } from "@/modules/courses/actions";

// No 0/O or 1/I, so a number read aloud or typed from paper isn't mistaken.
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newNumber() {
  let id = "";
  for (let i = 0; i < 10; i++) id += alphabet[randomInt(alphabet.length)];
  return `MDA-${new Date().getUTCFullYear()}-${id}`;
}

/** The day the student finished the last thing the certificate needs. */
async function completionDate(userId: string, courseId: string) {
  const [lesson, assignment, project, attempt, grand, defence] =
    await Promise.all([
      db.lessonProgress.aggregate({
        where: { userId, lesson: { module: { courseId } } },
        _max: { completedAt: true },
      }),
      db.submission.aggregate({
        where: { userId, status: "PASSED", assignment: { courseId } },
        _max: { gradedAt: true },
      }),
      db.projectSubmission.aggregate({
        where: { userId, status: "PASSED", project: { courseId } },
        _max: { gradedAt: true },
      }),
      db.attempt.aggregate({
        where: { userId, courseId, passed: true },
        _min: { createdAt: true },
      }),
      db.grandProjectSubmission.aggregate({
        where: { userId, status: "PASSED", grandProject: { courseId } },
        _max: { gradedAt: true },
      }),
      db.defence.aggregate({
        where: { userId, courseId, outcome: "PASSED" },
        _max: { scheduledAt: true },
      }),
    ]);
  const dates = [
    lesson._max.completedAt,
    assignment._max.gradedAt,
    project._max.gradedAt,
    attempt._min.createdAt,
    grand._max.gradedAt,
    defence._max.scheduledAt,
  ].filter((d): d is Date => d instanceof Date);
  return new Date(Math.max(...dates.map((d) => d.getTime())));
}

export async function claimCertificate(courseId: string): Promise<ActionState> {
  const user = await requireRole("STUDENT");
  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId: user.id, courseId } },
  });
  if (!enrollment) return { error: "You aren't enrolled in this course." };

  const existing = await db.certificate.findUnique({
    where: { userId_courseId: { userId: user.id, courseId } },
  });
  if (existing) return {};

  // Checked again here, on the server, every time. The page is not trusted.
  const needs = await getRequirements(user.id, enrollment);
  if (!needs.complete)
    return { error: "You haven't met every requirement yet." };

  const course = await db.course.findUniqueOrThrow({ where: { id: courseId } });
  const completedAt = await completionDate(user.id, courseId);
  for (let tries = 0; tries < 5; tries++) {
    try {
      await db.certificate.create({
        data: {
          number: newNumber(),
          userId: user.id,
          courseId,
          studentName: user.name,
          courseTitle: course.title,
          completedAt,
        },
      });
      break;
    } catch (e) {
      // Someone else (or a double click) already issued it: that's fine.
      if (
        await db.certificate.findUnique({
          where: { userId_courseId: { userId: user.id, courseId } },
        })
      )
        break;
      if (tries === 4) throw e;
    }
  }
  revalidatePath("/", "layout");
  return {};
}

// Empty, a full https link, or a path inside this site such as /signature.png.
const imageUrl = z
  .string()
  .trim()
  .max(2000)
  .refine(
    (v) =>
      v === "" ||
      (v.startsWith("/") && !v.startsWith("//")) ||
      /^https?:\/\/\S+$/.test(v),
    "Use a full link starting with https://, or leave it blank.",
  );

export async function updateCertificateSettings(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireRole("ADMIN");
  const parsed = z
    .object({
      signatoryName: z.string().trim().max(100),
      signatoryTitle: z.string().trim().max(100),
      signatureUrl: imageUrl,
      logoUrl: imageUrl,
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await db.certificateSetting.upsert({
    where: { id: "main" },
    create: { id: "main", ...parsed.data },
    update: parsed.data,
  });
  revalidatePath("/", "layout");
  return { message: "Certificate settings saved." };
}
