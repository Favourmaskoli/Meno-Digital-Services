import "server-only";
import { db } from "@/lib/db";

export function listRecentPayments() {
  return db.payment.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      user: { select: { name: true, email: true } },
      course: { select: { title: true } },
    },
  });
}
