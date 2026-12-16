"use client";

import MuxPlayer from "@mux/mux-player-react";
import type { PlaybackTokens } from "@/modules/lessons/mux";

export function VideoPlayer({
  playbackId,
  tokens,
  title,
}: {
  playbackId: string;
  tokens: PlaybackTokens;
  title: string;
}) {
  return (
    <MuxPlayer
      playbackId={playbackId}
      tokens={tokens}
      streamType="on-demand"
      metadata={{ video_title: title }}
      accentColor="#1b4fe0"
      style={{ width: "100%", aspectRatio: "16 / 9" }}
    />
  );
}
