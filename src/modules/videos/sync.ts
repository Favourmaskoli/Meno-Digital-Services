import "server-only";
import { db } from "@/lib/db";
import { maxVideoSeconds } from "@/modules/settings/queries";
import { getProvider } from "./providers";

/**
 * Asks the provider how one video is doing and saves the answer.
 * Used by the dashboard refresh button and by the Mux webhook, so both behave the same.
 * Returns true if anything changed.
 */
export async function syncVideo(videoId: string): Promise<boolean> {
  const video = await db.video.findUnique({
    where: { id: videoId },
    include: {
      grandSubmission: { select: { id: true } },
    },
  });
  if (!video || video.status === "READY" || video.status === "NONE")
    return false;
  const provider = getProvider(video.provider);
  const result = await provider.refresh(video);
  if (!result) return false;

  // A student's video that is too long is thrown away so it doesn't cost money to keep.
  // Weekly project videos and Grand Project videos have separate limits (Admin, Settings).
  const limitSeconds = video.ownerId
    ? await maxVideoSeconds(video.grandSubmission ? "grand" : "weekly")
    : 0;
  if (
    video.ownerId &&
    result.status === "READY" &&
    (result.durationSeconds ?? 0) > limitSeconds
  ) {
    const limit = Math.round(limitSeconds / 60);
    const { count } = await db.video.updateMany({
      where: { id: videoId, status: video.status },
      data: {
        status: "ERRORED",
        durationSeconds: result.durationSeconds,
        errorMessage: `This video is longer than the ${limit} minute limit. Upload a shorter one.`,
        providerData: {},
      },
    });
    if (count) await provider.remove({ ...video, providerData: result.data });
    return true;
  }

  const { count } = await db.video.updateMany({
    where: { id: videoId, providerData: { equals: video.providerData ?? {} } },
    data: {
      status: result.status,
      errorMessage:
        result.status === "ERRORED"
          ? "Mux couldn't process this file. Try uploading it again."
          : "",
      ...(result.durationSeconds !== undefined && {
        durationSeconds: result.durationSeconds,
      }),
      ...(result.data && { providerData: result.data as object }),
    },
  });
  return count > 0;
}
