"use client";

import MuxUploader from "@mux/mux-uploader-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { VideoPlayer } from "@/components/video-player";
import type { ActionState } from "@/modules/courses/actions";
import type { PlaybackSource } from "@/modules/videos/providers/types";

type Status = "NONE" | "UPLOADING" | "PROCESSING" | "READY" | "ERRORED";

const statusText: Record<Status, string> = {
  NONE: "No video yet",
  UPLOADING: "Uploading",
  PROCESSING: "Processing, this takes a minute or two",
  READY: "Ready",
  ERRORED: "Failed",
};

/** A student's own presentation video for a project: upload, watch, replace or remove. */
export function ProjectVideo({
  start,
  refresh,
  remove,
  title,
  status,
  errorMessage,
  source,
  locked,
  required,
  maxMinutes,
  heading,
  hint,
}: {
  /** Server actions already bound to the project, so this works for weekly and Grand Projects. */
  start: () => Promise<{ url: string } | { error: string }>;
  refresh: () => Promise<ActionState>;
  remove: () => Promise<ActionState>;
  title: string;
  status: Status;
  errorMessage: string;
  source: PlaybackSource | null;
  locked: boolean;
  required: boolean;
  maxMinutes?: number;
  /** Replaces the default heading, for uses other than a student's presentation. */
  heading?: string;
  /** Replaces the default help text. */
  hint?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const waiting = status === "UPLOADING" || status === "PROCESSING";
  // Bound actions are new functions on every render; keep the latest one without restarting the timer.
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  });

  useEffect(() => {
    if (!waiting) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      const result = await refreshRef.current().catch(() => ({
        error: "We couldn't check the video. Refresh the page.",
      }));
      if (stopped) return;
      setError(result.error ?? null);
      router.refresh();
      timer = setTimeout(check, 6000);
    };
    timer = setTimeout(check, 2000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [waiting, router]);

  return (
    <section className="panel space-y-3" data-project-video>
      <h2 className="font-semibold">
        {heading ?? `Video presentation${required ? "" : " (optional)"}`}
      </h2>
      <p className="text-sm" data-video-status>
        {statusText[status]}
      </p>
      {status === "READY" && source && (
        <VideoPlayer source={source} title={title} />
      )}
      {status === "ERRORED" && errorMessage && (
        <p role="alert" className="text-sm text-red-700">
          {errorMessage}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {!locked && !open && !waiting && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-outline btn-small"
            onClick={() => setOpen(true)}
          >
            {status === "NONE" ? "Upload video" : "Replace video"}
          </button>
          {status !== "NONE" && !required && (
            <button
              type="button"
              className="btn btn-outline btn-small"
              onClick={async () => {
                if (!confirm("Remove this video?")) return;
                const result = await remove();
                setError(result.error ?? null);
                router.refresh();
              }}
            >
              Remove video
            </button>
          )}
        </div>
      )}
      {open && !locked && (
        <MuxUploader
          endpoint={async () => {
            setError(null);
            const started = await start();
            if ("error" in started) {
              setError(started.error);
              throw new Error(started.error);
            }
            return started.url;
          }}
          onSuccess={() => {
            setOpen(false);
            router.refresh();
          }}
        />
      )}
      <p className="text-sm text-slate-600">
        {hint ??
          `Record your presentation and upload it here. Videos can be at most ${maxMinutes} minutes long. Press Submit below once it shows as ready.`}
      </p>
    </section>
  );
}
