import type {
  VideoProvider as ProviderId,
  VideoStatus,
} from "@/generated/prisma/client";

/** What a provider needs to know about one video. */
export type VideoRecord = {
  id: string;
  provider: ProviderId;
  /** Set for a student's own video, empty for course lesson videos. */
  ownerId?: string | null;
  status: VideoStatus;
  providerData: unknown;
};

/**
 * What the player receives. It says how to play, never which company hosts it
 * or any secret. Another provider can add its own source type later.
 */
export type PlaybackSource =
  | {
      type: "mux";
      playbackId: string;
      tokens: { playback: string; thumbnail: string; storyboard: string };
    }
  | { type: "file"; src: string; mimeType: string };

export type RefreshResult = {
  status: VideoStatus;
  durationSeconds?: number;
  data?: Record<string, unknown>;
};

/** Every hosting option implements this. Lessons and players only talk to this shape. */
export interface VideoProviderAdapter {
  id: ProviderId;
  label: string;
  /** Shown next to the option when it can't be used yet. */
  unavailableReason(): string | null;
  /** Gives the browser a one-time place to send the file. No secrets leave the server. */
  createUpload(video: VideoRecord): Promise<{
    uploadUrl: string;
    data: Record<string, unknown>;
  }>;
  /** Asks the provider how upload and processing are going. */
  refresh(video: VideoRecord): Promise<RefreshResult | null>;
  /** Best effort: removes the stored file so it stops costing money. */
  remove(video: VideoRecord): Promise<void>;
  /** Removes the stored file and throws if the provider could not. */
  removeOrThrow(video: VideoRecord): Promise<void>;
  /** Only call after checking the viewer may watch this video. */
  playback(
    video: VideoRecord,
    options: { notAfter?: Date | null },
  ): PlaybackSource | null;
}
