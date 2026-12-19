import "server-only";
import { db } from "@/lib/db";

const inOrder = [{ position: "asc" as const }, { id: "asc" as const }];

export function listPublishedCourses() {
  return db.course.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { createdAt: "asc" },
    include: { instructors: { select: { user: { select: { name: true } } } } },
  });
}

/** Public course page. Selects lesson titles only, so lesson content stays private. */
export function getPublishedCourse(slug: string) {
  return db.course.findFirst({
    where: { slug, status: "PUBLISHED" },
    include: {
      instructors: { select: { user: { select: { name: true } } } },
      modules: {
        orderBy: inOrder,
        select: {
          id: true,
          title: true,
          lessons: {
            orderBy: inOrder,
            select: {
              id: true,
              title: true,
              isPreview: true,
              videos: { where: { status: "READY" }, select: { id: true } },
            },
          },
        },
      },
    },
  });
}

export function listAllCourses() {
  return db.course.findMany({ orderBy: { createdAt: "desc" } });
}

export function listCoursesTaughtBy(userId: string) {
  return db.course.findMany({
    where: { instructors: { some: { userId } } },
    orderBy: { createdAt: "desc" },
  });
}

export function getCourseForEditing(id: string) {
  return db.course.findUnique({
    where: { id },
    include: {
      modules: {
        orderBy: inOrder,
        include: {
          resources: { orderBy: inOrder },
          lessons: {
            orderBy: inOrder,
            include: {
              videos: { orderBy: [{ position: "asc" }, { id: "asc" }] },
              images: { orderBy: inOrder },
              resources: { orderBy: inOrder },
            },
          },
        },
      },
      instructors: {
        include: { user: { select: { id: true, name: true, email: true } } },
      },
    },
  });
}

export function listInstructorUsers() {
  return db.user.findMany({
    where: { role: "INSTRUCTOR" },
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true },
  });
}
