"use client";

import MuxPlayer from "@mux/mux-player-react";
import type { PlaybackSource } from "@/modules/videos/providers/types";

/**
 * One player for every video. It only knows how to play a source; it doesn't know
 * or care which company stores the file.
 */
export function VideoPlayer({
  source,
  title,
  onEnded,
}: {
  source: PlaybackSource;
  title: string;
  onEnded?: () => void;
}) {
  if (source.type === "mux") {
    return (
      <MuxPlayer
        playbackId={source.playbackId}
        tokens={source.tokens}
        streamType="on-demand"
        metadata={{ video_title: title }}
        accentColor="#1b4fe0"
        onEnded={onEnded}
        style={{ width: "100%", aspectRatio: "16 / 9" }}
      />
    );
  }
  return (
    <video
      controls
      preload="metadata"
      title={title}
      onEnded={onEnded}
      className="aspect-video w-full rounded-lg bg-black"
    >
      <source src={source.src} type={source.mimeType} />
    </video>
  );
}
