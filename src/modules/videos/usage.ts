import "server-only";
import { db } from "@/lib/db";

/** What we have stored with Mux, counted from our own records. Not Mux's invoice. */
export async function videoUsage() {
  const [
    byStatus,
    lessonMinutes,
    studentMinutes,
    perCourse,
    stuck,
    recordings,
  ] = await Promise.all([
    db.video.groupBy({ by: ["status"], _count: true }),
    db.video.aggregate({
      where: { status: "READY", lessonId: { not: null } },
      _sum: { durationSeconds: true },
      _count: true,
    }),
    db.video.aggregate({
      where: { status: "READY", ownerId: { not: null } },
      _sum: { durationSeconds: true },
      _count: true,
    }),
    db.$queryRaw<{ title: string; videos: bigint; seconds: bigint | null }[]>`
        SELECT c."title", COUNT(v."id") AS videos, SUM(v."durationSeconds") AS seconds
        FROM "video" v
        JOIN "lesson" l ON l."id" = v."lessonId"
        JOIN "module" m ON m."id" = l."moduleId"
        JOIN "course" c ON c."id" = m."courseId"
        WHERE v."status" = 'READY'
        GROUP BY c."title"
        ORDER BY seconds DESC NULLS LAST`,
    db.video.count({
      where: {
        status: { in: ["UPLOADING", "PROCESSING"] },
        createdAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      },
    }),
    db.video.aggregate({
      where: { status: "READY", liveClassId: { not: null } },
      _sum: { durationSeconds: true },
      _count: true,
    }),
  ]);
  return {
    recordings: {
      videos: recordings._count,
      seconds: recordings._sum.durationSeconds ?? 0,
    },
    byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count])),
    lesson: {
      videos: lessonMinutes._count,
      seconds: lessonMinutes._sum.durationSeconds ?? 0,
    },
    student: {
      videos: studentMinutes._count,
      seconds: studentMinutes._sum.durationSeconds ?? 0,
    },
    perCourse: perCourse.map((r) => ({
      title: r.title,
      videos: Number(r.videos),
      seconds: Number(r.seconds ?? 0),
    })),
    stuck,
  };
}
