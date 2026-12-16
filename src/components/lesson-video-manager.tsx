"use client";

import MuxUploader from "@mux/mux-uploader-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ActionButton } from "@/components/forms";
import {
  refreshVideo,
  removeVideo,
  startVideoUpload,
} from "@/modules/lessons/actions";

type Status = "NONE" | "UPLOADING" | "PROCESSING" | "READY" | "ERRORED";

export function LessonVideoManager({
  lessonId,
  title,
  status,
  enabled,
}: {
  lessonId: string;
  title: string;
  status: Status;
  enabled: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const waiting = status === "UPLOADING" || status === "PROCESSING";

  useEffect(() => {
    if (!waiting || !enabled) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      try {
        const result = await refreshVideo(lessonId);
        if (!stopped) setError(result.error ?? null);
      } catch {
        if (!stopped)
          setError("We couldn't check the video. Refresh the page.");
      }
      if (!stopped) timer = setTimeout(check, 6000);
    };
    timer = setTimeout(check, 1500);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [waiting, enabled, lessonId]);

  if (!enabled) {
    return (
      <p className="text-sm text-slate-500">
        Add your Mux keys to .env to upload videos.
      </p>
    );
  }

  const labels: Record<Status, string> = {
    NONE: "No video yet",
    UPLOADING: "Waiting for the upload to finish",
    PROCESSING: "Mux is processing the video. This can take a few minutes.",
    READY: "Video ready",
    ERRORED: "That video didn't upload. Try again.",
  };
  const canUpload =
    status === "NONE" || status === "ERRORED" || status === "UPLOADING";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-slate-600">{labels[status]}</span>
        {canUpload && !open && (
          <button
            type="button"
            className="btn btn-outline btn-small"
            onClick={() => setOpen(true)}
          >
            {status === "UPLOADING" ? "Start again" : "Upload video"}
          </button>
        )}
        {status !== "NONE" && (
          <ActionButton
            className="btn btn-outline btn-small"
            label={`Remove video from ${title}`}
            confirm={`Remove the video from "${title}"? This deletes it from Mux.`}
            action={async () => {
              setOpen(false);
              return removeVideo(lessonId);
            }}
          >
            Remove video
          </ActionButton>
        )}
      </div>
      {open && canUpload && (
        <MuxUploader
          endpoint={async () => {
            setError(null);
            try {
              return (await startVideoUpload(lessonId)).url;
            } catch (e) {
              setError(
                "We couldn't start the upload. Check your Mux keys and try again.",
              );
              throw e;
            }
          }}
          onSuccess={() => {
            setOpen(false);
            router.refresh();
          }}
        />
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
