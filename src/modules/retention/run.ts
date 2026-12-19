import "server-only";
import { db } from "@/lib/db";
import { sendEmail } from "@/modules/notifications/email";
import { deleteStudentVideo } from "./delete";
import { listRetentionItems } from "./queries";

const day = 24 * 60 * 60 * 1000;
const fmt = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Africa/Lagos",
});

/**
 * The daily job. Warns every admin about videos due soon (once per video and date),
 * then deletes videos that are due. Videos on hold are skipped.
 */
export async function runRetention(now = new Date()) {
  const { items, warningDays } = await listRetentionItems(now);
  const live = items.filter((i) => !i.hold);

  // 1. Warn about videos due within the warning window, once per due date.
  const soon = live.filter(
    (i) =>
      i.dueAt > now && i.dueAt.getTime() - now.getTime() <= warningDays * day,
  );
  const sent = await db.retentionNotice.findMany({
    where: { videoId: { in: soon.map((i) => i.videoId) } },
  });
  const done = new Set(sent.map((n) => `${n.videoId}:${n.dueAt.getTime()}`));
  const fresh = soon.filter(
    (i) => !done.has(`${i.videoId}:${i.dueAt.getTime()}`),
  );
  let warned = 0;
  if (fresh.length) {
    const admins = await db.user.findMany({
      where: { role: "ADMIN" },
      select: { email: true },
    });
    const text = [
      `These student videos will be deleted from Mux within ${warningDays} days.`,
      `To keep one, open Admin, Video usage and press "Keep this video".`,
      "",
      ...fresh.map(
        (i) =>
          `- ${i.studentName} (${i.studentEmail}), ${i.courseTitle}, ${i.kind === "grand" ? "Grand Project" : "weekly project"}: deleted on ${fmt.format(i.dueAt)}`,
      ),
    ].join("\n");
    const results = await Promise.allSettled(
      admins.map((a) =>
        sendEmail({
          to: a.email,
          subject: `${fresh.length} student video(s) will be deleted soon`,
          text,
        }),
      ),
    );
    // Only remember the warning if at least one admin got it, so a failure is retried tomorrow.
    if (admins.length && results.some((r) => r.status === "fulfilled")) {
      await db.retentionNotice.createMany({
        data: fresh.map((i) => ({ videoId: i.videoId, dueAt: i.dueAt })),
        skipDuplicates: true,
      });
      warned = fresh.length;
    }
  }

  // 2. Delete what is due.
  let deleted = 0;
  let failed = 0;
  for (const i of live.filter((i) => i.dueAt <= now)) {
    const r = await deleteStudentVideo(i.videoId, "retention", {
      courseId: i.courseId,
    });
    if (r.ok) deleted++;
    else failed++;
  }
  return { warned, deleted, failed };
}
