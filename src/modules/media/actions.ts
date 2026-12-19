"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/modules/auth/guards";
import type { ActionState } from "@/modules/courses/actions";
import { assertCanEditCurriculum } from "@/modules/courses/permissions";
import { deleteObjects } from "@/modules/storage/client";
import { readImage, saveImage } from "@/modules/storage/images";

/** Replaces (or sets) a course's cover image. Admin only. */
export async function setCoverImage(
  courseId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireRole("ADMIN");
  const image = await readImage(form.get("cover"));
  if (!image) return { error: "Choose an image to upload." };
  if (!image.ok) return { error: image.error };
  const course = await db.course.findUnique({ where: { id: courseId } });
  if (!course) return { error: "Course not found." };

  const key = await saveImage("covers", image);
  try {
    await db.course.update({
      where: { id: courseId },
      data: { coverImageKey: key },
    });
  } catch (error) {
    await deleteObjects([key]);
    throw error;
  }
  await deleteObjects([course.coverImageKey]);
  revalidatePath("/", "layout");
  return { message: "Cover image saved." };
}

export async function removeCoverImage(courseId: string): Promise<ActionState> {
  await requireRole("ADMIN");
  const course = await db.course.findUnique({ where: { id: courseId } });
  if (!course) return { error: "Course not found." };
  await db.course.update({
    where: { id: courseId },
    data: { coverImageKey: null },
  });
  await deleteObjects([course.coverImageKey]);
  revalidatePath("/", "layout");
  return {};
}

async function editableLesson(lessonId: string) {
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    include: { module: true },
  });
  if (!lesson) throw new Error("Lesson not found.");
  await assertCanEditCurriculum(lesson.module.courseId);
  return lesson;
}

async function editableImage(imageId: string) {
  const image = await db.lessonImage.findUnique({
    where: { id: imageId },
    include: { lesson: { include: { module: true } } },
  });
  if (!image) throw new Error("Image not found.");
  await assertCanEditCurriculum(image.lesson.module.courseId);
  return image;
}

const details = z.object({
  altText: z
    .string()
    .trim()
    .min(1, "Describe the image for people who can't see it (alt text).")
    .max(300),
  caption: z.string().trim().max(500),
  placement: z.enum(["TOP", "BOTTOM", "LEFT", "RIGHT"], {
    error: "Choose where the image goes.",
  }),
});

const parseDetails = (form: FormData) =>
  details.safeParse({
    altText: form.get("altText") ?? "",
    caption: form.get("caption") ?? "",
    placement: form.get("placement"),
  });

export async function addLessonImage(
  lessonId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await editableLesson(lessonId);
  const parsed = parseDetails(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const image = await readImage(form.get("image"));
  if (!image) return { error: "Choose an image to upload." };
  if (!image.ok) return { error: image.error };

  const key = await saveImage("lessons", image);
  try {
    const last = await db.lessonImage.aggregate({
      where: { lessonId },
      _max: { position: true },
    });
    await db.lessonImage.create({
      data: {
        ...parsed.data,
        lessonId,
        storageKey: key,
        position: (last._max.position ?? 0) + 1,
      },
    });
  } catch (error) {
    await deleteObjects([key]);
    throw error;
  }
  revalidatePath("/", "layout");
  return { message: "Image added." };
}

export async function updateLessonImage(
  imageId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const existing = await editableImage(imageId);
  const parsed = parseDetails(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  // A new file is optional: without one only the details change.
  const upload = await readImage(form.get("image"));
  if (upload && !upload.ok) return { error: upload.error };
  const key = upload ? await saveImage("lessons", upload) : undefined;
  try {
    await db.lessonImage.update({
      where: { id: imageId },
      data: { ...parsed.data, ...(key && { storageKey: key }) },
    });
  } catch (error) {
    await deleteObjects([key]);
    throw error;
  }
  if (key) await deleteObjects([existing.storageKey]);
  revalidatePath("/", "layout");
  return { message: "Saved." };
}

export async function moveLessonImage(
  imageId: string,
  by: -1 | 1,
): Promise<ActionState> {
  const image = await editableImage(imageId);
  await db.$transaction(async (tx) => {
    const all = await tx.lessonImage.findMany({
      where: { lessonId: image.lessonId },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    const i = all.findIndex((x) => x.id === imageId);
    const j = i + by;
    if (i < 0 || j < 0 || j >= all.length) return;
    [all[i], all[j]] = [all[j], all[i]];
    for (const [n, x] of all.entries())
      await tx.lessonImage.update({
        where: { id: x.id },
        data: { position: n + 1 },
      });
  });
  revalidatePath("/", "layout");
  return {};
}

export async function deleteLessonImage(imageId: string): Promise<ActionState> {
  const image = await editableImage(imageId);
  await db.lessonImage.delete({ where: { id: imageId } });
  await deleteObjects([image.storageKey]);
  revalidatePath("/", "layout");
  return {};
}
