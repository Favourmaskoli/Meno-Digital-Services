import "server-only";
import { db } from "@/lib/db";
import { addAccess } from "@/modules/enrollments/access";
import { verifyTransaction } from "./paystack";

/**
 * The only place that grants course access for a payment. Called by both the
 * return page and the webhook, possibly at the same time, so it must be safe to repeat.
 * It never trusts the browser or the webhook body: it asks Paystack what happened.
 */
export async function settlePayment(reference: string) {
  const payment = await db.payment.findUnique({ where: { reference } });
  if (!payment) return null;
  if (payment.status === "SUCCESS" || payment.status === "REVIEW")
    return payment.status;

  const tx = await verifyTransaction(reference);

  if (tx.status !== "success") {
    if (tx.status === "failed") {
      await db.payment.updateMany({
        where: { id: payment.id, status: "PENDING" },
        data: { status: "FAILED" },
      });
      return "FAILED" as const;
    }
    return payment.status;
  }

  if (
    tx.reference !== reference ||
    tx.currency !== "NGN" ||
    tx.amount !== payment.amountKobo
  ) {
    await db.payment.updateMany({
      where: { id: payment.id, status: { in: ["PENDING", "FAILED"] } },
      data: { status: "REVIEW" },
    });
    return "REVIEW" as const;
  }

  await db.$transaction(async (t) => {
    // Lock the buyer's row, so two payments for the same student are applied one after the other.
    await t.$queryRaw`SELECT 1 FROM "user" WHERE "id" = ${payment.userId} FOR UPDATE`;
    const claimed = await t.payment.updateMany({
      where: { id: payment.id, status: { in: ["PENDING", "FAILED"] } },
      data: { status: "SUCCESS", paidAt: new Date() },
    });
    if (claimed.count === 0) return; // another request already granted it

    const key = {
      userId_courseId: { userId: payment.userId, courseId: payment.courseId },
    };
    const existing = await t.enrollment.findUnique({ where: key });
    if (existing) {
      await t.$queryRaw`SELECT 1 FROM "enrollment" WHERE "id" = ${existing.id} FOR UPDATE`;
      const fresh = await t.enrollment.findUniqueOrThrow({ where: key });
      await t.enrollment.update({
        where: key,
        data: { expiresAt: addAccess(fresh.expiresAt, payment.accessDays) },
      });
    } else {
      await t.enrollment.create({
        data: {
          userId: payment.userId,
          courseId: payment.courseId,
          expiresAt: addAccess(undefined, payment.accessDays),
        },
      });
    }
  });
  return "SUCCESS" as const;
}
