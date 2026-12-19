"use client";

import MuxUploader from "@mux/mux-uploader-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ActionButton, ActionForm } from "@/components/forms";
import { VideoPlayer } from "@/components/video-player";
import {
  addVideo,
  moveVideo,
  refreshVideo,
  removeVideo,
  replaceVideo,
  startVideoUpload,
  updateVideo,
} from "@/modules/videos/actions";
import type { PlaybackSource } from "@/modules/videos/providers/types";

type Status = "NONE" | "UPLOADING" | "PROCESSING" | "READY" | "ERRORED";

export type ManagedVideo = {
  id: string;
  title: string;
  description: string;
  required: boolean;
  provider: "MUX" | "NEON";
  errorMessage?: string;
  status: Status;
  durationSeconds: number | null;
  source: PlaybackSource | null;
};

export type ProviderChoice = {
  id: "MUX" | "NEON";
  label: string;
  unavailableReason: string | null;
};

const small = "btn btn-outline btn-small";

const statusText: Record<Status, string> = {
  NONE: "No file yet",
  UPLOADING: "Waiting for the upload to finish",
  PROCESSING: "Processing. This can take a few minutes.",
  READY: "Ready",
  ERRORED: "That upload failed. Try again.",
};

function minutes(seconds: number | null) {
  if (seconds === null) return "";
  const m = Math.floor(seconds / 60);
  return `${m}:${String(seconds % 60).padStart(2, "0")}`;
}

function VideoRow({
  video,
  index,
  count,
}: {
  video: ManagedVideo;
  index: number;
  count: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const waiting = video.status === "UPLOADING" || video.status === "PROCESSING";
  const canUpload =
    video.provider === "MUX" &&
    (video.status === "NONE" ||
      video.status === "ERRORED" ||
      video.status === "UPLOADING");

  useEffect(() => {
    if (!waiting) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      try {
        const result = await refreshVideo(video.id);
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
  }, [waiting, video.id]);

  return (
    <li
      className="space-y-2 rounded-lg border border-slate-200 p-3"
      data-video-row={video.title}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">
          {index + 1}. {video.title}
          <span className="ml-2 font-normal text-slate-600">
            Mux
            {" · "}
            {statusText[video.status]}
            {video.durationSeconds !== null &&
              ` · ${minutes(video.durationSeconds)}`}
            {!video.required && " · optional"}
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          {index > 0 && (
            <ActionButton
              className={small}
              label={`Move video ${video.title} up`}
              action={moveVideo.bind(null, video.id, -1)}
            >
              Up
            </ActionButton>
          )}
          {index < count - 1 && (
            <ActionButton
              className={small}
              label={`Move video ${video.title} down`}
              action={moveVideo.bind(null, video.id, 1)}
            >
              Down
            </ActionButton>
          )}
          {video.status !== "NONE" && (
            <ActionButton
              className={small}
              label={`Replace video ${video.title}`}
              confirm={`Replace the file for "${video.title}"? The current file is deleted from Mux. Students keep their watched marks.`}
              action={async () => {
                setOpen(true);
                return replaceVideo(video.id);
              }}
            >
              Replace file
            </ActionButton>
          )}
          <ActionButton
            className={small}
            label={`Remove video ${video.title}`}
            confirm={`Remove "${video.title}"? The file is deleted and can't be recovered. The lesson itself stays.`}
            action={removeVideo.bind(null, video.id)}
          >
            Remove
          </ActionButton>
        </div>
      </div>

      {canUpload && !open && (
        <button type="button" className={small} onClick={() => setOpen(true)}>
          {video.status === "UPLOADING"
            ? "Start the upload again"
            : "Upload file"}
        </button>
      )}
      {open && canUpload && (
        <MuxUploader
          endpoint={async () => {
            setError(null);
            const started = await startVideoUpload(video.id);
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
      {video.status === "ERRORED" && video.errorMessage && (
        <p role="alert" className="text-sm text-red-700">
          {video.errorMessage}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {video.status === "READY" && video.source && (
        <details>
          <summary className="cursor-pointer text-sm text-slate-600">
            Watch video
          </summary>
          <div className="mt-2">
            <VideoPlayer source={video.source} title={video.title} />
          </div>
        </details>
      )}
      <details>
        <summary className="cursor-pointer text-sm text-slate-600">
          Edit details
        </summary>
        <ActionForm
          action={updateVideo.bind(null, video.id)}
          submit="Save video details"
          className="mt-2 space-y-3"
        >
          <label className="field">
            <span>Video title</span>
            <input name="title" required defaultValue={video.title} />
          </label>
          <label className="field">
            <span>Description (optional)</span>
            <textarea
              name="description"
              rows={2}
              defaultValue={video.description}
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="required"
              defaultChecked={video.required}
            />
            Students must watch this video to complete the lesson
          </label>
        </ActionForm>
      </details>
    </li>
  );
}

export function LessonVideosManager({
  lessonId,
  videos,
  providers,
}: {
  lessonId: string;
  videos: ManagedVideo[];
  providers: ProviderChoice[];
}) {
  const firstUsable = providers.find((p) => !p.unavailableReason)?.id ?? "";
  return (
    <div className="space-y-2">
      {videos.length === 0 && (
        <p className="text-sm text-slate-600">No videos yet.</p>
      )}
      {videos.length > 0 && (
        <ol className="space-y-2">
          {videos.map((v, i) => (
            <VideoRow key={v.id} video={v} index={i} count={videos.length} />
          ))}
        </ol>
      )}
      <details>
        <summary className="cursor-pointer text-sm font-medium">
          Add a video
        </summary>
        <ActionForm
          action={addVideo.bind(null, lessonId)}
          submit="Add video"
          className="mt-2 space-y-3"
        >
          <label className="field">
            <span>Video title</span>
            <input name="title" required />
          </label>
          <label className="field">
            <span>Description (optional)</span>
            <textarea name="description" rows={2} />
          </label>
          <label className="field max-w-72">
            <span>Where to host it</span>
            <select name="provider" defaultValue={firstUsable}>
              {providers.map((p) => (
                <option
                  key={p.id}
                  value={p.id}
                  disabled={Boolean(p.unavailableReason)}
                >
                  {p.label}
                  {p.unavailableReason ? ` (${p.unavailableReason})` : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="required" defaultChecked />
            Students must watch this video to complete the lesson
          </label>
        </ActionForm>
      </details>
    </div>
  );
}
