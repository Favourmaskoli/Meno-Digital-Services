"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/modules/auth/guards";
import type { ActionState } from "@/modules/courses/actions";

const whole = (label: string, min: number, max: number) =>
  z.coerce
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(min, `${label} must be at least ${min}.`)
    .max(max, `${label} can't be more than ${max}.`);

const schema = z.object({
  weeklyVideoMaxMinutes: whole("Weekly project video limit", 1, 120),
  grandVideoMaxMinutes: whole("Grand Project video limit", 1, 180),
  videoRetentionMonths: whole("Retention period", 1, 120),
  retentionWarningDays: whole("Warning period", 1, 365),
});

export async function saveSettings(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireRole("ADMIN");
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await db.appSetting.upsert({
    where: { id: "main" },
    update: parsed.data,
    create: { id: "main", ...parsed.data },
  });
  revalidatePath("/", "layout");
  return {
    message:
      "Settings saved. Video limits apply to new uploads. Retention uses the new period from the next daily run.",
  };
}

const lineSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300),
  maxPoints: z.number().int().min(1).max(100),
});

export async function saveDefaultRubric(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireRole("ADMIN");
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
  if (lines.length < 2) return { error: "Add at least two lines." };
  if (lines.some((l) => !Number.isInteger(l.maxPoints)))
    return { error: "Give every line a whole number of points." };
  const parsed = z.array(lineSchema).safeParse(lines);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const total = parsed.data.reduce((n, l) => n + l.maxPoints, 0);
  if (total !== 100)
    return { error: `The points must add up to 100. They add up to ${total}.` };
  await db.$transaction([
    db.defaultRubricCriterion.deleteMany({}),
    db.defaultRubricCriterion.createMany({
      data: parsed.data.map((l, i) => ({ ...l, position: i + 1 })),
    }),
  ]);
  revalidatePath("/", "layout");
  return {
    message:
      "Default rubric saved. Courses with their own rubric are not changed.",
  };
}
