import "server-only";
import { db } from "@/lib/db";

export function listAssignmentsForStaff(courseId: string) {
  return db.assignment.findMany({
    where: { courseId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: {
      submissions: {
        where: { OR: [{ text: { not: "" } }, { link: { not: "" } }] },
        orderBy: { submittedAt: "asc" },
        include: { user: { select: { name: true, email: true } } },
      },
    },
  });
}

export function listAssignmentsForStudent(userId: string, courseId: string) {
  return db.assignment.findMany({
    where: { courseId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: { submissions: { where: { userId } } },
  });
}
