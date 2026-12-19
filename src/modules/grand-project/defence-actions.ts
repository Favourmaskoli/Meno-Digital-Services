"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/modules/auth/server";
import type { ActionState } from "@/modules/courses/actions";
import { assertCanEditCurriculum } from "@/modules/courses/permissions";
import { defencePassPercent, defenceRubric } from "./defence-rubric";

const fields = z.object({
  scheduledAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Choose a date and time."),
  durationMinutes: z.coerce
    .number("Enter the length in minutes.")
    .int()
    .min(10, "A defence is at least 10 minutes.")
    .max(240, "A defence can be at most 240 minutes."),
  meetingUrl: z
    .url({
      protocol: /^https?$/,
      error: "Enter the full meeting link, starting with https://",
    })
    .max(2000),
  notes: z.string().trim().max(1000),
});

/** The form's date and time is in Nigerian time (UTC+1). */
const fromLagos = (local: string) => new Date(`${local}:00+01:00`);

/** Only people who can mark defences for this course may be assessors. */
async function validAssessors(courseId: string, ids: string[]) {
  const found = await db.user.findMany({
    where: {
      id: { in: ids },
      OR: [
        { role: "ADMIN" },
        { role: "INSTRUCTOR", teaching: { some: { courseId } } },
      ],
    },
    select: { id: true },
  });
  return found.length === ids.length;
}

function parseForm(form: FormData) {
  const parsed = fields.safeParse({
    scheduledAt: form.get("scheduledAt") ?? "",
    durationMinutes: form.get("durationMinutes") ?? "",
    meetingUrl: String(form.get("meetingUrl") ?? "").trim(),
    notes: form.get("notes") ?? "",
  });
  if (!parsed.success)
    return { error: parsed.error.issues[0].message } as const;
  const when = fromLagos(parsed.data.scheduledAt);
  if (Number.isNaN(when.getTime()))
    return { error: "Choose a date and time." } as const;
  return { data: { ...parsed.data, scheduledAt: when } } as const;
}

export async function scheduleDefence(
  courseId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await assertCanEditCurriculum(courseId);
  const parsed = parseForm(form);
  if (!parsed.data) return { error: parsed.error };
  if (parsed.data.scheduledAt.getTime() < Date.now())
    return { error: "Choose a time in the future." };

  const studentId = String(form.get("studentId") ?? "");
  const grand = await db.grandProject.findUnique({ where: { courseId } });
  if (!grand) return { error: "This course has no Grand Project." };
  const handedIn = await db.grandProjectSubmission.findFirst({
    where: {
      grandProjectId: grand.id,
      userId: studentId,
      handedInAt: { not: null },
    },
  });
  if (!handedIn)
    return {
      error: "Choose a student who has handed in their Grand Project.",
    };
  const open = await db.defence.findFirst({
    where: {
      courseId,
      userId: studentId,
      OR: [{ status: "SCHEDULED" }, { outcome: "PASSED" }],
    },
  });
  if (open)
    return {
      error:
        open.outcome === "PASSED"
          ? "This student has already passed their defence."
          : "This student already has a defence scheduled. Change or cancel it instead.",
    };

  const assessorIds = [...new Set(form.getAll("assessor").map(String))];
  if (assessorIds.length === 0)
    return { error: "Choose at least one assessor." };
  if (!(await validAssessors(courseId, assessorIds)))
    return {
      error: "Assessors must be admins or instructors on this course.",
    };

  await db.defence.create({
    data: {
      ...parsed.data,
      courseId,
      userId: studentId,
      assessors: { create: assessorIds.map((userId) => ({ userId })) },
    },
  });
  revalidatePath("/", "layout");
  return { message: "Defence scheduled." };
}

async function editableDefence(defenceId: string) {
  const defence = await db.defence.findUnique({ where: { id: defenceId } });
  if (!defence) throw new Error("Defence not found.");
  await assertCanEditCurriculum(defence.courseId);
  return defence;
}

export async function updateDefence(
  defenceId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const defence = await editableDefence(defenceId);
  if (defence.status !== "SCHEDULED")
    return { error: "Only a scheduled defence can be changed." };
  const parsed = parseForm(form);
  if (!parsed.data) return { error: parsed.error };
  if (parsed.data.scheduledAt.getTime() < Date.now())
    return { error: "Choose a time in the future." };
  await db.defence.update({ where: { id: defenceId }, data: parsed.data });
  revalidatePath("/", "layout");
  return { message: "Saved." };
}

export async function cancelDefence(defenceId: string): Promise<ActionState> {
  const defence = await editableDefence(defenceId);
  if (defence.status !== "SCHEDULED")
    return { error: "Only a scheduled defence can be cancelled." };
  await db.defence.update({
    where: { id: defenceId },
    data: { status: "CANCELLED" },
  });
  revalidatePath("/", "layout");
  return {};
}

/** The student did not attend. They can be given a new defence. */
export async function markNoShow(defenceId: string): Promise<ActionState> {
  const defence = await editableDefence(defenceId);
  if (defence.status !== "SCHEDULED")
    return { error: "Only a scheduled defence can be marked." };
  if (defence.scheduledAt.getTime() > Date.now())
    return { error: "The defence hasn't happened yet." };
  await db.defence.update({
    where: { id: defenceId },
    data: { status: "NO_SHOW" },
  });
  revalidatePath("/", "layout");
  return {};
}

/** One assessor's marks. When every assessor has marked, the defence is decided. */
export async function submitAssessment(
  defenceId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const user = session.user;
  if (user.role !== "ADMIN" && user.role !== "INSTRUCTOR")
    return { error: "You are not an assessor for this defence." };
  const defence = await db.defence.findUnique({
    where: { id: defenceId },
    include: { assessors: true },
  });
  if (!defence || !defence.assessors.some((a) => a.userId === user.id))
    return { error: "You are not an assessor for this defence." };
  if (defence.status !== "SCHEDULED")
    return { error: "This defence is no longer open for marking." };
  if (defence.scheduledAt.getTime() > Date.now())
    return { error: "You can mark a defence once it has started." };

  const marks: {
    criterion: string;
    maxPoints: number;
    points: number;
    comment: string;
    position: number;
  }[] = [];
  for (const [i, line] of defenceRubric.entries()) {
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
  const comment = String(form.get("comment") ?? "")
    .trim()
    .slice(0, 2000);

  try {
    await db.$transaction(async (tx) => {
      // Re-read inside the transaction so two assessors finishing together both count.
      const fresh = await tx.defence.findUniqueOrThrow({
        where: { id: defenceId },
      });
      if (fresh.status !== "SCHEDULED") throw new Error("closed");
      await tx.defenceAssessment.create({
        data: {
          defenceId,
          assessorId: user.id,
          scorePercent,
          comment,
          scores: { create: marks },
        },
      });
      const all = await tx.defenceAssessment.findMany({ where: { defenceId } });
      if (all.length >= defence.assessors.length) {
        const average = Math.round(
          all.reduce((n, a) => n + a.scorePercent, 0) / all.length,
        );
        await tx.defence.update({
          where: { id: defenceId },
          data: {
            status: "COMPLETED",
            scorePercent: average,
            outcome: average >= defencePassPercent ? "PASSED" : "FAILED",
          },
        });
      }
    });
  } catch (error) {
    // The unique (defence, assessor) pair means a second submission lands here.
    console.error("Could not save a defence assessment:", error);
    return {
      error: "Your marks for this defence are already saved, or it has closed.",
    };
  }
  revalidatePath("/", "layout");
  return { message: "Marks saved." };
}
