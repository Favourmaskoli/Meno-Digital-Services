"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/modules/auth/guards";
import type { ActionState } from "@/modules/courses/actions";
import { assertCanEditCurriculum } from "@/modules/courses/permissions";
import { isActive } from "@/modules/enrollments/access";
import { getProvider } from "./providers";
import { MuxError } from "./providers/mux-api";
import { syncVideo } from "./sync";

async function editableVideo(videoId: string) {
  const video = await db.video.findUnique({
    where: { id: videoId },
    include: { lesson: { include: { module: true } } },
  });
  // Student videos are not edited from the curriculum screens.
  if (!video || !video.lesson) throw new Error("Video not found.");
  await assertCanEditCurriculum(video.lesson.module.courseId);
  return { ...video, lesson: video.lesson, lessonId: video.lesson.id };
}

const details = z.object({
  title: z.string().trim().min(1, "Give the video a title.").max(150),
  description: z.string().trim().max(2000),
  required: z.boolean(),
});

function parseDetails(form: FormData) {
  return details.safeParse({
    title: form.get("title") ?? "",
    description: form.get("description") ?? "",
    required: form.get("required") === "on",
  });
}

export async function addVideo(
  lessonId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    include: { module: true },
  });
  if (!lesson) return { error: "Lesson not found." };
  await assertCanEditCurriculum(lesson.module.courseId);

  const provider = z.enum(["MUX"]).safeParse(form.get("provider"));
  if (!provider.success) return { error: "Choose where to host the video." };
  const reason = getProvider(provider.data).unavailableReason();
  if (reason) return { error: `That option isn't available yet: ${reason}.` };
  const parsed = parseDetails(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const last = await db.video.aggregate({
    where: { lessonId },
    _max: { position: true },
  });
  await db.video.create({
    data: {
      ...parsed.data,
      lessonId,
      provider: provider.data,
      position: (last._max.position ?? 0) + 1,
    },
  });
  revalidatePath("/", "layout");
  return { message: "Video added. Now upload the file." };
}

export async function updateVideo(
  videoId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await editableVideo(videoId);
  const parsed = parseDetails(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await db.video.update({ where: { id: videoId }, data: parsed.data });
  revalidatePath("/", "layout");
  return { message: "Saved." };
}

/** Swaps a video with its neighbour. */
export async function moveVideo(
  videoId: string,
  by: -1 | 1,
): Promise<ActionState> {
  const video = await editableVideo(videoId);
  await db.$transaction(async (tx) => {
    const all = await tx.video.findMany({
      where: { lessonId: video.lessonId },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    const i = all.findIndex((v) => v.id === videoId);
    const j = i + by;
    if (i < 0 || j < 0 || j >= all.length) return;
    [all[i], all[j]] = [all[j], all[i]];
    // Renumber from 1 so positions never collide.
    for (const [n, v] of all.entries())
      await tx.video.update({ where: { id: v.id }, data: { position: n + 1 } });
  });
  revalidatePath("/", "layout");
  return {};
}

export async function startVideoUpload(
  videoId: string,
): Promise<{ url: string } | { error: string }> {
  const video = await editableVideo(videoId);
  const provider = getProvider(video.provider);
  const reason = provider.unavailableReason();
  if (reason) return { error: `Video uploads aren't available: ${reason}.` };
  if (video.status === "READY" || video.status === "PROCESSING")
    return { error: "Replace or remove the current video first." };
  // Starting again: drop the abandoned upload so it can't be used later.
  await provider.remove(video);
  let upload;
  try {
    upload = await provider.createUpload(video);
  } catch (error) {
    console.error("Could not start a video upload:", error);
    return {
      error:
        error instanceof MuxError
          ? error.friendly
          : "We couldn't start the upload. Try again in a moment.",
    };
  }
  await db.video.update({
    where: { id: videoId },
    data: {
      status: "UPLOADING",
      errorMessage: "",
      providerData: upload.data as object,
      durationSeconds: null,
    },
  });
  return { url: upload.uploadUrl };
}

/** Asks the provider how the upload is going and saves the answer. */
export async function refreshVideo(videoId: string): Promise<ActionState> {
  await editableVideo(videoId);
  try {
    await syncVideo(videoId);
  } catch (error) {
    console.error("Could not check video status:", error);
    return {
      error:
        error instanceof MuxError
          ? error.friendly
          : "We couldn't reach the video host. Try again in a moment.",
    };
  }
  revalidatePath("/", "layout");
  return {};
}

/** Throws away the uploaded file but keeps the video's title, place and settings. */
export async function replaceVideo(videoId: string): Promise<ActionState> {
  const video = await editableVideo(videoId);
  await db.video.update({
    where: { id: videoId },
    data: {
      status: "NONE",
      providerData: {},
      durationSeconds: null,
      errorMessage: "",
    },
  });
  await getProvider(video.provider).remove(video);
  revalidatePath("/", "layout");
  return {};
}

export async function removeVideo(videoId: string): Promise<ActionState> {
  const video = await editableVideo(videoId);
  await db.video.delete({ where: { id: videoId } });
  await getProvider(video.provider).remove(video);
  revalidatePath("/", "layout");
  return {};
}

/** Called by the player when a student reaches the end of a video. */
export async function markVideoWatched(videoId: string): Promise<ActionState> {
  const user = await requireRole("STUDENT");
  const video = await db.video.findUnique({
    where: { id: videoId },
    include: { lesson: { include: { module: true } } },
  });
  if (!video || !video.lesson || video.status !== "READY")
    return { error: "This video isn't available." };
  const enrollment = await db.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId: user.id,
        courseId: video.lesson.module.courseId,
      },
    },
  });
  if (!enrollment || !isActive(enrollment))
    return { error: "You don't have access to this video." };
  await db.videoProgress.upsert({
    where: { userId_videoId: { userId: user.id, videoId } },
    create: { userId: user.id, videoId },
    update: {},
  });
  revalidatePath("/", "layout");
  return {};
}
