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
      videos: { some: { status: "READY" } },
      module: { course: { slug, status: "PUBLISHED" } },
    },
    select: {
      title: true,
      videos: {
        where: { status: "READY" },
        orderBy: [{ position: "asc" }, { id: "asc" }],
        select: {
          id: true,
          title: true,
          description: true,
          provider: true,
          status: true,
          providerData: true,
        },
      },
    },
  });
}

/** Completed and total lesson counts for each of a student's courses. */
export async function progressForCourses(userId: string, courseIds: string[]) {
  const [totals, done] = await Promise.all([
    db.lesson.groupBy({
      by: ["moduleId"],
      where: { module: { courseId: { in: courseIds } } },
      _count: true,
    }),
    db.lessonProgress.findMany({
      where: { userId, lesson: { module: { courseId: { in: courseIds } } } },
      select: {
        lesson: { select: { module: { select: { courseId: true } } } },
      },
    }),
  ]);
  const modules = await db.module.findMany({
    where: { courseId: { in: courseIds } },
    select: { id: true, courseId: true },
  });
  const byModule = new Map(modules.map((m) => [m.id, m.courseId]));
  const result = new Map<string, { done: number; total: number }>(
    courseIds.map((id) => [id, { done: 0, total: 0 }]),
  );
  for (const t of totals)
    result.get(byModule.get(t.moduleId)!)!.total += t._count;
  for (const d of done) result.get(d.lesson.module.courseId)!.done += 1;
  return result;
}
