import "server-only";
import { db } from "@/lib/db";

export function listEnrollmentsFor(userId: string) {
  return db.enrollment.findMany({
    where: { userId },
    orderBy: { enrolledAt: "desc" },
    include: {
      course: {
        select: {
          id: true,
          title: true,
          slug: true,
          summary: true,
          coverImageKey: true,
          durationWeeks: true,
          instructors: { select: { user: { select: { name: true } } } },
        },
      },
    },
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
          grandProject: { select: { id: true } },
          modules: {
            orderBy: inOrder,
            include: {
              resources: { orderBy: inOrder },
              lessons: {
                orderBy: inOrder,
                include: {
                  videos: {
                    orderBy: [{ position: "asc" }, { id: "asc" }],
                  },
                  images: { orderBy: inOrder },
                  resources: { orderBy: inOrder },
                },
              },
            },
          },
        },
      },
    },
  });
}
