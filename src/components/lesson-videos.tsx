"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { VideoPlayer } from "@/components/video-player";
import { markVideoWatched } from "@/modules/videos/actions";
import type { PlaybackSource } from "@/modules/videos/providers/types";

export type StudentVideo = {
  id: string;
  title: string;
  description: string;
  required: boolean;
  watched: boolean;
  source: PlaybackSource | null;
};

/** Every video in a lesson, in order, for an enrolled student. */
export function LessonVideos({ videos }: { videos: StudentVideo[] }) {
  const router = useRouter();
  const [seen, setSeen] = useState<Set<string>>(new Set());
  if (videos.length === 0)
    return (
      <p className="panel text-slate-600">
        There&apos;s no video for this lesson yet.
      </p>
    );

  return (
    <div className="space-y-6">
      {videos.map((v, i) => (
        <section key={v.id} className="space-y-2" data-video={v.title}>
          {videos.length > 1 && (
            <h2 className="font-semibold">
              {i + 1}. {v.title}
              <span className="ml-2 text-sm font-normal text-slate-600">
                {v.watched || seen.has(v.id)
                  ? "Watched"
                  : v.required
                    ? "Required"
                    : "Optional"}
              </span>
            </h2>
          )}
          {v.source ? (
            <VideoPlayer
              source={v.source}
              title={v.title}
              onEnded={async () => {
                if (v.watched || seen.has(v.id)) return;
                const result = await markVideoWatched(v.id);
                if (!result.error) {
                  setSeen((s) => new Set(s).add(v.id));
                  router.refresh();
                }
              }}
            />
          ) : (
            <p className="panel text-slate-600">
              This video isn&apos;t available right now.
            </p>
          )}
          {v.description && (
            <p className="text-sm whitespace-pre-line text-slate-700">
              {v.description}
            </p>
          )}
        </section>
      ))}
    </div>
  );
}
