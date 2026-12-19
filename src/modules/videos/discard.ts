import "server-only";
import { getProvider } from "./providers";
import type { VideoRecord } from "./providers/types";

/** Deletes the files behind videos at the host. Safe to call with none. */
export async function discardVideoFiles(videos: VideoRecord[]) {
  await Promise.allSettled(
    videos.map((v) => getProvider(v.provider).remove(v)),
  );
}
