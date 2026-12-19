import "server-only";
import { db } from "@/lib/db";
import { getSettings } from "@/modules/settings/queries";

export type RetentionItem = {
  videoId: string;
  kind: "weekly" | "grand";
  studentId: string;
  studentName: string;
  studentEmail: string;
  courseId: string;
  courseTitle: string;
  accessEndedAt: Date;
  dueAt: Date;
  hold: boolean;
  durationSeconds: number | null;
};

/** Adds whole calendar months, keeping the day where possible. */
export function addMonths(date: Date, months: number) {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
  ).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

/**
 * Every student video whose owner's access to the course has an end date, with the date
 * it will be deleted: access end plus the retention period. Worked out fresh each time, so
 * extending a student's access automatically moves the date. Lifetime access is never listed.
 */
export async function listRetentionItems(
  now = new Date(),
): Promise<{ items: RetentionItem[]; months: number; warningDays: number }> {
  const settings = await getSettings();
  const videos = await db.video.findMany({
    where: { ownerId: { not: null } },
    select: {
      id: true,
      ownerId: true,
      retentionHold: true,
      durationSeconds: true,
      owner: { select: { name: true, email: true } },
      submission: { select: { project: { select: { courseId: true } } } },
      grandSubmission: {
        select: { grandProject: { select: { courseId: true } } },
      },
    },
  });
  const rows = videos.flatMap((v) => {
    const courseId =
      v.submission?.project.courseId ??
      v.grandSubmission?.grandProject.courseId;
    return courseId && v.ownerId && v.owner
      ? [
          {
            v,
            courseId,
            kind: v.grandSubmission ? ("grand" as const) : ("weekly" as const),
          },
        ]
      : [];
  });
  if (!rows.length)
    return {
      items: [],
      months: settings.videoRetentionMonths,
      warningDays: settings.retentionWarningDays,
    };
  const enrollments = await db.enrollment.findMany({
    where: {
      expiresAt: { not: null },
      OR: rows.map((r) => ({ userId: r.v.ownerId!, courseId: r.courseId })),
    },
    select: {
      userId: true,
      courseId: true,
      expiresAt: true,
      course: { select: { title: true } },
    },
  });
  const byKey = new Map(
    enrollments.map((e) => [`${e.userId}:${e.courseId}`, e]),
  );
  const items: RetentionItem[] = [];
  for (const r of rows) {
    const e = byKey.get(`${r.v.ownerId}:${r.courseId}`);
    if (!e?.expiresAt) continue;
    items.push({
      videoId: r.v.id,
      kind: r.kind,
      studentId: r.v.ownerId!,
      studentName: r.v.owner!.name,
      studentEmail: r.v.owner!.email,
      courseId: r.courseId,
      courseTitle: e.course.title,
      accessEndedAt: e.expiresAt,
      dueAt: addMonths(e.expiresAt, settings.videoRetentionMonths),
      hold: r.v.retentionHold,
      durationSeconds: r.v.durationSeconds,
    });
  }
  items.sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
  void now;
  return {
    items,
    months: settings.videoRetentionMonths,
    warningDays: settings.retentionWarningDays,
  };
}

export async function recentRetentionLog(take = 20) {
  return db.retentionLog.findMany({ orderBy: { createdAt: "desc" }, take });
}
