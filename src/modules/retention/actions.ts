"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/modules/auth/guards";
import type { ActionState } from "@/modules/courses/actions";
import { deleteStudentVideo } from "./delete";

export async function setVideoHold(
  videoId: string,
  hold: boolean,
): Promise<ActionState> {
  await requireRole("ADMIN");
  const { count } = await db.video.updateMany({
    where: { id: videoId, ownerId: { not: null } },
    data: { retentionHold: hold },
  });
  if (!count) return { error: "That video no longer exists." };
  revalidatePath("/admin/video-usage");
  return {};
}

export async function deleteVideoNow(videoId: string): Promise<ActionState> {
  await requireRole("ADMIN");
  const r = await deleteStudentVideo(videoId, "admin");
  revalidatePath("/admin/video-usage");
  return r.ok ? {} : { error: r.error ?? "Could not delete the video." };
}
