"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireRole } from "@/modules/auth/guards";
import { assertCanEditCurriculum } from "./permissions";
import { deleteObjects } from "@/modules/storage/client";
import { getProvider } from "@/modules/videos/providers";

async function discardVideos(
  videos: {
    id: string;
    provider: "MUX" | "NEON";
    status: "NONE" | "UPLOADING" | "PROCESSING" | "READY" | "ERRORED";
    providerData: unknown;
  }[],
) {
  for (const video of videos) await getProvider(video.provider).remove(video);
}

/** Keys of images and thumbnails that go away with a lesson or module. */
async function storedFiles(
  lessonWhere: { lessonId: string } | { lesson: { moduleId: string } },
  moduleWhere: { moduleId: string } | undefined,
) {
  const [images, lessonResources, moduleResources] = await Promise.all([
    db.lessonImage.findMany({
      where: lessonWhere,
      select: { storageKey: true },
    }),
    db.resource.findMany({
      where: lessonWhere,
      select: { thumbnailKey: true },
    }),
    moduleWhere
      ? db.resource.findMany({
          where: moduleWhere,
          select: { thumbnailKey: true },
        })
      : Promise.resolve([]),
  ]);
  return [
    ...images.map((i) => i.storageKey),
    ...lessonResources.map((r) => r.thumbnailKey),
    ...moduleResources.map((r) => r.thumbnailKey),
  ];
}

// Server actions can be called directly by anyone on the internet,
// so every one of them checks who is asking before it does anything.

export type ActionState = { error?: string; message?: string };

async function courseOfModule(moduleId: string) {
  const found = await db.module.findUnique({ where: { id: moduleId } });
  if (!found) throw new Error("Module not found.");
  await assertCanEditCurriculum(found.courseId);
  return found;
}

async function courseOfLesson(lessonId: string) {
  const found = await db.lesson.findUnique({
    where: { id: lessonId },
    include: { module: true },
  });
  if (!found) throw new Error("Lesson not found.");
  await assertCanEditCurriculum(found.module.courseId);
  return found;
}

const courseSchema = z.object({
  title: z.string().trim().min(3, "Give the course a title.").max(150),
  summary: z.string().trim().min(3, "Add a short summary.").max(250),
  description: z.string().trim().max(5000),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED", "ALL_LEVELS"]),
  price: z.coerce
    .number("Enter the price in naira.")
    .int("Use whole naira, without kobo.")
    .min(1, "Enter a price above ₦0.")
    .max(20_000_000, "That price is too high."),
  durationWeeks: z.coerce
    .number("Enter the course length in weeks.")
    .int("Use a whole number of weeks.")
    .min(1, "A course must be at least 1 week long.")
    .max(52, "A course can be at most 52 weeks long."),
  requireProjects: z.boolean(),
  requireGrandProject: z.boolean(),
  requireDefence: z.boolean(),
  accessDays: z.union([
    z.literal("").transform(() => null),
    z.coerce
      .number()
      .int("Access days must be a whole number.")
      .min(1, "Access must be at least 1 day, or blank for lifetime.")
      .max(36500),
  ]),
});

function parseCourse(form: FormData) {
  const result = courseSchema.safeParse({
    ...Object.fromEntries(form),
    requireProjects: form.get("requireProjects") === "on",
    requireGrandProject: form.get("requireGrandProject") === "on",
    requireDefence: form.get("requireDefence") === "on",
  });
  if (!result.success) return { error: result.error.issues[0].message };
  if (result.data.requireDefence && !result.data.requireGrandProject)
    return {
      error:
        "A defence is about the Grand Project. Require the Grand Project too.",
    };
  const { price, ...rest } = result.data;
  return { data: { ...rest, priceKobo: price * 100 } };
}

export async function createCourse(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireRole("ADMIN");
  const parsed = parseCourse(form);
  if (!parsed.data) return { error: parsed.error };
  if (parsed.data.requireGrandProject)
    return {
      error:
        "Create the course first, add its Grand Project, then turn the requirement on.",
    };

  const base =
    parsed.data.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "course";
  let slug = base;
  for (let n = 2; await db.course.findUnique({ where: { slug } }); n++)
    slug = `${base}-${n}`;

  const course = await db.course.create({ data: { ...parsed.data, slug } });
  redirect(`/admin/courses/${course.id}`);
}

export async function updateCourse(
  id: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireRole("ADMIN");
  const parsed = parseCourse(form);
  if (!parsed.data) return { error: parsed.error };
  if (
    parsed.data.requireGrandProject &&
    !(await db.grandProject.findUnique({ where: { courseId: id } }))
  )
    return {
      error:
        "Add the Grand Project first (Weekly projects page, Grand Project), then turn the requirement on.",
    };
  const late = await db.project.findFirst({
    where: { courseId: id, weekNumber: { gt: parsed.data.durationWeeks } },
    orderBy: { weekNumber: "asc" },
  });
  if (late)
    return {
      error: `Week ${late.weekNumber} has a project ("${late.title}"). Move or delete it before shortening the course to ${parsed.data.durationWeeks} weeks.`,
    };
  await db.$transaction([
    db.course.update({ where: { id }, data: parsed.data }),
    // A module can't stay in a week the course no longer has.
    db.module.updateMany({
      where: { courseId: id, weekNumber: { gt: parsed.data.durationWeeks } },
      data: { weekNumber: null },
    }),
  ]);
  revalidatePath("/", "layout");
  return { message: "Changes saved." };
}

export async function setPublished(
  id: string,
  publish: boolean,
): Promise<ActionState> {
  await requireRole("ADMIN");
  if (publish) {
    const lessons = await db.lesson.count({
      where: { module: { courseId: id } },
    });
    if (lessons === 0)
      return { error: "Add at least one lesson before publishing." };
    const course = await db.course.findUniqueOrThrow({ where: { id } });
    const covered = await db.project.groupBy({
      by: ["weekNumber"],
      where: { courseId: id },
    });
    const have = new Set(covered.map((c) => c.weekNumber));
    const missing = Array.from(
      { length: course.durationWeeks },
      (_, i) => i + 1,
    ).filter((w) => !have.has(w));
    if (missing.length > 0)
      return {
        error: `Every week needs at least one project before publishing. Missing: week ${missing.join(", ")}.`,
      };
    if (
      course.requireGrandProject &&
      !(await db.grandProject.findUnique({ where: { courseId: id } }))
    )
      return {
        error:
          "This course requires a Grand Project. Add it before publishing.",
      };
  }
  await db.course.update({
    where: { id },
    data: { status: publish ? "PUBLISHED" : "DRAFT" },
  });
  revalidatePath("/", "layout");
  return {};
}

export async function assignInstructor(
  courseId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await requireRole("ADMIN");
  const userId = String(form.get("userId") ?? "");
  const user = await db.user.findFirst({
    where: { id: userId, role: "INSTRUCTOR" },
  });
  if (!user) return { error: "Choose an instructor." };
  await db.courseInstructor.upsert({
    where: { courseId_userId: { courseId, userId } },
    create: { courseId, userId },
    update: {},
  });
  revalidatePath("/", "layout");
  return {};
}

export async function removeInstructor(
  courseId: string,
  userId: string,
): Promise<ActionState> {
  await requireRole("ADMIN");
  await db.courseInstructor.deleteMany({ where: { courseId, userId } });
  revalidatePath("/", "layout");
  return {};
}

const titleSchema = z.string().trim().min(1, "Enter a title.").max(150);

export async function addModule(
  courseId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await assertCanEditCurriculum(courseId);
  const title = titleSchema.safeParse(form.get("title"));
  if (!title.success) return { error: title.error.issues[0].message };
  const last = await db.module.aggregate({
    where: { courseId },
    _max: { position: true },
  });
  await db.module.create({
    data: {
      courseId,
      title: title.data,
      position: (last._max.position ?? 0) + 1,
    },
  });
  revalidatePath("/", "layout");
  return {};
}

export async function renameModule(
  moduleId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const title = titleSchema.safeParse(form.get("title"));
  if (!title.success) return { error: title.error.issues[0].message };
  const { courseId } = await courseOfModule(moduleId);
  const { durationWeeks } = await db.course.findUniqueOrThrow({
    where: { id: courseId },
  });
  const rawWeek = String(form.get("weekNumber") ?? "");
  const weekNumber = rawWeek === "" ? null : Number(rawWeek);
  if (
    weekNumber !== null &&
    (!Number.isInteger(weekNumber) ||
      weekNumber < 1 ||
      weekNumber > durationWeeks)
  )
    return { error: `Choose a week from 1 to ${durationWeeks}.` };
  await db.module.update({
    where: { id: moduleId },
    data: { title: title.data, weekNumber },
  });
  revalidatePath("/", "layout");
  return { message: "Saved." };
}

export async function deleteModule(moduleId: string): Promise<ActionState> {
  await courseOfModule(moduleId);
  const videos = await db.video.findMany({
    where: { lesson: { moduleId } },
  });
  const files = await storedFiles({ lesson: { moduleId } }, { moduleId });
  await db.module.delete({ where: { id: moduleId } });
  await discardVideos(videos);
  await deleteObjects(files);
  revalidatePath("/", "layout");
  return {};
}

export async function moveModule(
  moduleId: string,
  by: -1 | 1,
): Promise<ActionState> {
  const { courseId } = await courseOfModule(moduleId);
  await db.$transaction(async (tx) => {
    const ids = (
      await tx.module.findMany({
        where: { courseId },
        orderBy: [{ position: "asc" }, { id: "asc" }],
      })
    ).map((m) => m.id);
    const from = ids.indexOf(moduleId);
    const to = from + (by < 0 ? -1 : 1);
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    for (const [i, id] of ids.entries()) {
      await tx.module.update({ where: { id }, data: { position: i + 1 } });
    }
  });
  revalidatePath("/", "layout");
  return {};
}

function parseLesson(form: FormData) {
  return z
    .object({
      title: titleSchema,
      description: z.string().trim().max(5000).default(""),
      required: z.boolean(),
    })
    .safeParse({
      title: form.get("title"),
      description: form.get("description") ?? "",
      required: form.get("required") === "on",
    });
}

export async function addLesson(
  moduleId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await courseOfModule(moduleId);
  const parsed = parseLesson(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const last = await db.lesson.aggregate({
    where: { moduleId },
    _max: { position: true },
  });
  await db.lesson.create({
    data: { ...parsed.data, moduleId, position: (last._max.position ?? 0) + 1 },
  });
  revalidatePath("/", "layout");
  return {};
}

export async function updateLesson(
  lessonId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await courseOfLesson(lessonId);
  const parsed = parseLesson(form);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await db.lesson.update({ where: { id: lessonId }, data: parsed.data });
  revalidatePath("/", "layout");
  return { message: "Saved." };
}

export async function deleteLesson(lessonId: string): Promise<ActionState> {
  await courseOfLesson(lessonId);
  const videos = await db.video.findMany({ where: { lessonId } });
  const files = await storedFiles({ lessonId }, undefined);
  await db.lesson.delete({ where: { id: lessonId } });
  await discardVideos(videos);
  await deleteObjects(files);
  revalidatePath("/", "layout");
  return {};
}

export async function moveLesson(
  lessonId: string,
  by: -1 | 1,
): Promise<ActionState> {
  const { moduleId } = await courseOfLesson(lessonId);
  await db.$transaction(async (tx) => {
    const ids = (
      await tx.lesson.findMany({
        where: { moduleId },
        orderBy: [{ position: "asc" }, { id: "asc" }],
      })
    ).map((l) => l.id);
    const from = ids.indexOf(lessonId);
    const to = from + (by < 0 ? -1 : 1);
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    for (const [i, id] of ids.entries()) {
      await tx.lesson.update({ where: { id }, data: { position: i + 1 } });
    }
  });
  revalidatePath("/", "layout");
  return {};
}
