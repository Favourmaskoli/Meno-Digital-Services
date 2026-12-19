import "server-only";
import { db } from "@/lib/db";
import { getProvider } from "@/modules/videos/providers";

/**
 * Deletes one student video: first the file at Mux, then our record.
 * If Mux can't be reached the record stays, so the next run tries again.
 * The student's written work, feedback and marks are not touched.
 */
export async function deleteStudentVideo(
  videoId: string,
  reason: "retention" | "admin",
  context: { userId?: string | null; courseId?: string | null } = {},
): Promise<{ ok: boolean; error?: string }> {
  const video = await db.video.findUnique({ where: { id: videoId } });
  if (!video || !video.ownerId)
    return { ok: false, error: "Not a student video." };
  try {
    await getProvider(video.provider).removeOrThrow(video);
  } catch (e) {
    const detail = e instanceof Error ? e.message : "Unknown error";
    await db.retentionLog.create({
      data: {
        videoId,
        userId: video.ownerId,
        courseId: context.courseId ?? null,
        reason,
        status: "FAILED",
        detail: detail.slice(0, 500),
      },
    });
    return { ok: false, error: detail };
  }
  await db.$transaction([
    db.video.delete({ where: { id: videoId } }),
    db.retentionNotice.deleteMany({ where: { videoId } }),
    db.retentionLog.create({
      data: {
        videoId,
        userId: video.ownerId,
        courseId: context.courseId ?? null,
        reason,
        status: "DELETED",
        detail: `${video.title}${video.durationSeconds ? `, ${video.durationSeconds}s` : ""}`,
      },
    }),
  ]);
  return { ok: true };
}
