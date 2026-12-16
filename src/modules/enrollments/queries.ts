import "server-only";
import { db } from "@/lib/db";

export function listEnrollmentsFor(userId: string) {
  return db.enrollment.findMany({
    where: { userId },
    orderBy: { enrolledAt: "desc" },
    include: { course: { select: { title: true, slug: true } } },
  });
}

export function listEnrollmentsIn(courseId: string) {
  return db.enrollment.findMany({
    where: { courseId },
    orderBy: { enrolledAt: "desc" },
    include: { user: { select: { name: true, email: true } } },
  });
}

export function findEnrollment(userId: string, courseId: string) {
  return db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
  });
}

/** A course with its lesson content, for an enrolled student. Check `isActive` before showing it. */
export function getEnrolledCourse(userId: string, slug: string) {
  const inOrder = [{ position: "asc" as const }, { id: "asc" as const }];
  return db.enrollment.findFirst({
    where: { userId, course: { slug } },
    include: {
      course: {
        include: {
          modules: {
            orderBy: inOrder,
            include: { lessons: { orderBy: inOrder } },
          },
        },
      },
    },
  });
}
