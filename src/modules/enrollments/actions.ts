"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/modules/auth/guards";
import type { ActionState } from "@/modules/courses/actions";
import { addAccess } from "./access";

export async function extendAccess(
  enrollmentId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireRole("ADMIN");
  const days = z.coerce
    .number()
    .int()
    .min(1)
    .max(36500)
    .safeParse(form.get("days"));
  if (!days.success) return { error: "Enter a whole number of days." };

  await db.$transaction(async (tx) => {
    // Lock the row so a payment arriving at the same moment isn't overwritten.
    await tx.$queryRaw`SELECT 1 FROM "enrollment" WHERE "id" = ${enrollmentId} FOR UPDATE`;
    const e = await tx.enrollment.findUniqueOrThrow({
      where: { id: enrollmentId },
    });
    await tx.enrollment.update({
      where: { id: enrollmentId },
      data: { expiresAt: addAccess(e.expiresAt, days.data) },
    });
  });
  revalidatePath("/", "layout");
  return { message: "Access extended." };
}
