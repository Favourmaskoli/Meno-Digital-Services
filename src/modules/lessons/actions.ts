"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/modules/auth/guards";
import type { ActionState } from "@/modules/courses/actions";
import { assertCanEditCurriculum } from "@/modules/courses/permissions";
import { isActive } from "@/modules/enrollments/access";
import {
  createUpload,
  discardLessonVideos,
  getAsset,
  getUpload,
  isMuxConfigured,
} from "./mux";

async function editableLesson(lessonId: string) {
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    include: { module: true },
  });
  if (!lesson) throw new Error("Lesson not found.");
  await assertCanEditCurriculum(lesson.module.courseId);
  return lesson;
}

export async function startVideoUpload(
  lessonId: string,
): Promise<{ url: string }> {
  const lesson = await editableLesson(lessonId);
  if (!isMuxConfigured())
    throw new Error("Video uploads aren't switched on yet.");
  if (lesson.videoStatus === "READY" || lesson.videoStatus === "PROCESSING") {
    throw new Error("Remove the current video first.");
  }
  await discardLessonVideos([lesson]);
  const upload = await createUpload(lessonId);
  await db.lesson.update({
    where: { id: lessonId },
    data: {
      videoStatus: "UPLOADING",
      muxUploadId: upload.id,
      muxAssetId: null,
      muxPlaybackId: null,
    },
  });
  return { url: upload.url };
}

/** Asks Mux how the upload is going and saves the answer. */
export async function refreshVideo(lessonId: string): Promise<ActionState> {
  const lesson = await editableLesson(lessonId);
  if (!lesson.muxUploadId || lesson.videoStatus === "READY") return {};

  try {
    const upload = await getUpload(lesson.muxUploadId);
    let data;
    if (upload.asset_id) {
      const asset = await getAsset(upload.asset_id);
      const playback = asset.playback_ids?.find((p) => p.policy === "signed");
      if (asset.status === "ready" && playback) {
        data = {
          videoStatus: "READY" as const,
          muxAssetId: upload.asset_id,
          muxPlaybackId: playback.id,
        };
      } else if (asset.status === "errored") {
        data = { videoStatus: "ERRORED" as const, muxAssetId: upload.asset_id };
      } else {
        data = {
          videoStatus: "PROCESSING" as const,
          muxAssetId: upload.asset_id,
        };
      }
    } else if (["errored", "cancelled", "timed_out"].includes(upload.status)) {
      data = { videoStatus: "ERRORED" as const };
    } else {
      return {};
    }
    // Only save if this is still the same upload (it may have been removed meanwhile).
    await db.lesson.updateMany({
      where: { id: lessonId, muxUploadId: lesson.muxUploadId },
      data,
    });
  } catch (error) {
    console.error("Could not check video status:", error);
    return { error: "We couldn't reach Mux. Try again in a moment." };
  }
  revalidatePath("/", "layout");
  return {};
}

export async function removeVideo(lessonId: string): Promise<ActionState> {
  const lesson = await editableLesson(lessonId);
  await db.lesson.update({
    where: { id: lessonId },
    data: {
      videoStatus: "NONE",
      muxUploadId: null,
      muxAssetId: null,
      muxPlaybackId: null,
    },
  });
  await discardLessonVideos([lesson]);
  revalidatePath("/", "layout");
  return {};
}

export async function setPreview(
  lessonId: string,
  isPreview: boolean,
): Promise<ActionState> {
  await requireRole("ADMIN");
  await db.lesson.update({ where: { id: lessonId }, data: { isPreview } });
  revalidatePath("/", "layout");
  return {};
}

export async function setLessonComplete(
  lessonId: string,
  done: boolean,
): Promise<ActionState> {
  const user = await requireRole("STUDENT");
  const enrollment = await db.enrollment.findFirst({
    where: {
      userId: user.id,
      course: { modules: { some: { lessons: { some: { id: lessonId } } } } },
    },
  });
  if (!enrollment || !isActive(enrollment))
    return { error: "You don't have access to this lesson." };

  if (done) {
    await db.lessonProgress.upsert({
      where: { userId_lessonId: { userId: user.id, lessonId } },
      create: { userId: user.id, lessonId },
      update: {},
    });
  } else {
    await db.lessonProgress.deleteMany({
      where: { userId: user.id, lessonId },
    });
  }
  revalidatePath("/", "layout");
  return {};
}
