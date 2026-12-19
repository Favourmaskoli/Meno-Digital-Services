import "server-only";
import { db } from "@/lib/db";
import { getProvider } from "./providers";
import type { PlaybackSource, VideoRecord } from "./providers/types";

export const videoOrder = [
  { position: "asc" as const },
  { id: "asc" as const },
];

/** The signed playback details for one video, or null if it can't be played. */
export function playbackFor(
  video: VideoRecord,
  notAfter?: Date | null,
): PlaybackSource | null {
  return getProvider(video.provider).playback(video, { notAfter });
}

export async function watchedVideoIds(userId: string, lessonIds: string[]) {
  const rows = await db.videoProgress.findMany({
    where: { userId, video: { lessonId: { in: lessonIds } } },
    select: { videoId: true },
  });
  return new Set(rows.map((r) => r.videoId));
}

/** Required, ready videos in a lesson that this student hasn't finished watching. */
export function unwatchedRequiredVideos(userId: string, lessonId: string) {
  return db.video.count({
    where: {
      lessonId,
      required: true,
      status: "READY",
      watched: { none: { userId } },
    },
  });
}
