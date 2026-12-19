"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/modules/auth/guards";
import type { ActionState } from "@/modules/courses/actions";
import { isActive } from "@/modules/enrollments/access";
import { unwatchedRequiredVideos } from "@/modules/videos/queries";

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
    const left = await unwatchedRequiredVideos(user.id, lessonId);
    if (left > 0)
      return {
        error: `Watch the ${left === 1 ? "required video" : `${left} required videos`} to the end first.`,
      };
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
