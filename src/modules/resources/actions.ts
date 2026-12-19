"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import type { ActionState } from "@/modules/courses/actions";
import { assertCanEditCurriculum } from "@/modules/courses/permissions";
import { deleteObjects } from "@/modules/storage/client";
import { readImage, saveImage } from "@/modules/storage/images";
import { checkExternalUrl } from "./url";

type Parent =
  | { lessonId: string; moduleId?: never }
  | { moduleId: string; lessonId?: never };

async function courseOfParent(parent: Parent) {
  if (parent.lessonId) {
    const lesson = await db.lesson.findUnique({
      where: { id: parent.lessonId },
      include: { module: true },
    });
    if (!lesson) throw new Error("Lesson not found.");
    return lesson.module.courseId;
  }
  const mod = await db.module.findUnique({
    where: { id: parent.moduleId! },
  });
  if (!mod) throw new Error("Module not found.");
  return mod.courseId;
}

async function editableResource(id: string) {
  const resource = await db.resource.findUnique({ where: { id } });
  if (!resource) throw new Error("Resource not found.");
  const courseId = await courseOfParent(
    resource.lessonId
      ? { lessonId: resource.lessonId }
      : { moduleId: resource.moduleId! },
  );
  await assertCanEditCurriculum(courseId);
  return resource;
}

const types = [
  "YOUTUBE",
  "VIDEO_LINK",
  "ARTICLE",
  "DOCUMENTATION",
  "PLATFORM",
  "OTHER",
] as const;

function parseFields(form: FormData) {
  const base = z
    .object({
      type: z.enum(types, { error: "Choose the kind of resource." }),
      title: z.string().trim().min(1, "Give the resource a title.").max(150),
      description: z.string().trim().max(1000),
    })
    .safeParse({
      type: form.get("type"),
      title: form.get("title") ?? "",
      description: form.get("description") ?? "",
    });
  if (!base.success) return { error: base.error.issues[0].message } as const;
  const url = checkExternalUrl(String(form.get("url") ?? ""), base.data.type);
  if (!url.ok) return { error: url.error } as const;
  return { data: { ...base.data, url: url.url } } as const;
}

async function nextPosition(parent: Parent) {
  const last = await db.resource.aggregate({
    where: parent.lessonId
      ? { lessonId: parent.lessonId }
      : { moduleId: parent.moduleId },
    _max: { position: true },
  });
  return (last._max.position ?? 0) + 1;
}

async function add(parent: Parent, form: FormData): Promise<ActionState> {
  await assertCanEditCurriculum(await courseOfParent(parent));
  const parsed = parseFields(form);
  if (!parsed.data) return { error: parsed.error };
  const thumb = await readImage(form.get("thumbnail"), 1024 * 1024);
  if (thumb && !thumb.ok) return { error: thumb.error };
  const key = thumb ? await saveImage("thumbs", thumb) : null;
  try {
    await db.resource.create({
      data: {
        ...parsed.data,
        ...parent,
        thumbnailKey: key,
        position: await nextPosition(parent),
      },
    });
  } catch (error) {
    await deleteObjects([key]);
    throw error;
  }
  revalidatePath("/", "layout");
  return { message: "Resource added." };
}

export async function addLessonResource(
  lessonId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  return add({ lessonId }, form);
}

export async function addModuleResource(
  moduleId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  return add({ moduleId }, form);
}

export async function updateResource(
  id: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const existing = await editableResource(id);
  const parsed = parseFields(form);
  if (!parsed.data) return { error: parsed.error };
  const thumb = await readImage(form.get("thumbnail"), 1024 * 1024);
  if (thumb && !thumb.ok) return { error: thumb.error };
  const removing = form.get("removeThumbnail") === "on";
  const key = thumb ? await saveImage("thumbs", thumb) : undefined;
  try {
    await db.resource.update({
      where: { id },
      data: {
        ...parsed.data,
        ...(key
          ? { thumbnailKey: key }
          : removing
            ? { thumbnailKey: null }
            : {}),
      },
    });
  } catch (error) {
    await deleteObjects([key]);
    throw error;
  }
  if (key || removing) await deleteObjects([existing.thumbnailKey]);
  revalidatePath("/", "layout");
  return { message: "Saved." };
}

export async function moveResource(
  id: string,
  by: -1 | 1,
): Promise<ActionState> {
  const resource = await editableResource(id);
  await db.$transaction(async (tx) => {
    const all = await tx.resource.findMany({
      where: resource.lessonId
        ? { lessonId: resource.lessonId }
        : { moduleId: resource.moduleId },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    const i = all.findIndex((x) => x.id === id);
    const j = i + by;
    if (i < 0 || j < 0 || j >= all.length) return;
    [all[i], all[j]] = [all[j], all[i]];
    for (const [n, x] of all.entries())
      await tx.resource.update({
        where: { id: x.id },
        data: { position: n + 1 },
      });
  });
  revalidatePath("/", "layout");
  return {};
}

export async function deleteResource(id: string): Promise<ActionState> {
  const resource = await editableResource(id);
  await db.resource.delete({ where: { id } });
  await deleteObjects([resource.thumbnailKey]);
  revalidatePath("/", "layout");
  return {};
}
