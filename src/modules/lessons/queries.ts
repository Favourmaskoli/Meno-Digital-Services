import "server-only";
import { db } from "@/lib/db";

export async function completedLessonIds(userId: string, courseId: string) {
  const rows = await db.lessonProgress.findMany({
    where: { userId, lesson: { module: { courseId } } },
    select: { lessonId: true },
  });
  return new Set(rows.map((r) => r.lessonId));
}

/** How many of a course's lessons each student has completed. */
export async function progressByStudent(courseId: string) {
  const [total, rows] = await Promise.all([
    db.lesson.count({ where: { module: { courseId } } }),
    db.lessonProgress.groupBy({
      by: ["userId"],
      where: { lesson: { module: { courseId } } },
      _count: true,
    }),
  ]);
  return { total, byUser: new Map(rows.map((r) => [r.userId, r._count])) };
}

export function findPreviewLesson(slug: string, lessonId: string) {
  return db.lesson.findFirst({
    where: {
      id: lessonId,
      isPreview: true,
      videoStatus: "READY",
      module: { course: { slug, status: "PUBLISHED" } },
    },
    select: { title: true, muxPlaybackId: true },
  });
}
