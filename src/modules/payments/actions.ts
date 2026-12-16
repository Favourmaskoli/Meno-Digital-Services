"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { requireRole } from "@/modules/auth/guards";
import type { ActionState } from "@/modules/courses/actions";
import { isActive } from "@/modules/enrollments/access";
import { findEnrollment } from "@/modules/enrollments/queries";
import { initializeTransaction } from "./paystack";

export async function startCheckout(courseId: string): Promise<ActionState> {
  const user = await requireRole("STUDENT");
  if (!user.emailVerified) return { error: "Verify your email address first." };
  if (!env.PAYSTACK_SECRET_KEY)
    return { error: "Payments aren't switched on yet." };

  // Price comes from the database, never from the browser.
  const course = await db.course.findFirst({
    where: { id: courseId, status: "PUBLISHED" },
  });
  if (!course) return { error: "This course isn't available." };

  const enrollment = await findEnrollment(user.id, course.id);
  if (enrollment && isActive(enrollment))
    return { error: "You already have this course." };

  const reference = `meno-${randomUUID()}`;
  await db.payment.create({
    data: {
      reference,
      userId: user.id,
      courseId: course.id,
      amountKobo: course.priceKobo,
      accessDays: course.accessDays,
    },
  });

  let url: string;
  try {
    url = await initializeTransaction({
      email: user.email,
      amountKobo: course.priceKobo,
      reference,
      callbackUrl: new URL(
        "/payments/callback",
        env.BETTER_AUTH_URL,
      ).toString(),
    });
  } catch (error) {
    console.error("Could not start checkout:", error);
    return {
      error: "We couldn't reach Paystack. Please try again in a moment.",
    };
  }
  redirect(url);
}
