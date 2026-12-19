import "server-only";
import { db } from "@/lib/db";

const inOrder = [
  { weekNumber: "asc" as const },
  { createdAt: "asc" as const },
  { id: "asc" as const },
];

export function listProjectsForStaff(courseId: string) {
  return db.project.findMany({
    where: { courseId },
    orderBy: inOrder,
    include: {
      submissions: {
        // Only work the student has pressed Submit on.
        where: { handedInAt: { not: null } },
        orderBy: { submittedAt: "asc" },
        include: {
          user: { select: { name: true, email: true } },
          video: true,
          scores: { orderBy: { position: "asc" as const } },
        },
      },
    },
  });
}

export function listProjectsForStudent(userId: string, courseId: string) {
  return db.project.findMany({
    where: { courseId },
    orderBy: inOrder,
    include: {
      submissions: {
        where: { userId },
        include: {
          video: true,
          scores: { orderBy: { position: "asc" as const } },
        },
      },
    },
  });
}

/** Weeks of the course that don't have a project yet. */
export async function weeksWithoutProjects(
  courseId: string,
  durationWeeks: number,
) {
  const covered = await db.project.groupBy({
    by: ["weekNumber"],
    where: { courseId },
  });
  const have = new Set(covered.map((c) => c.weekNumber));
  return Array.from({ length: durationWeeks }, (_, i) => i + 1).filter(
    (w) => !have.has(w),
  );
}

export function dueDate(enrolledAt: Date, dueAfterDays: number) {
  return new Date(enrolledAt.getTime() + dueAfterDays * 86_400_000);
}

export const isPast = (when: Date) => when.getTime() < Date.now();
