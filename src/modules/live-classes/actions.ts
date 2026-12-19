"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import type { ActionState } from "@/modules/courses/actions";
import { assertCanEditCurriculum } from "@/modules/courses/permissions";
import { getProvider } from "@/modules/videos/providers";
import { MuxError } from "@/modules/videos/providers/mux-api";
import { discardVideoFiles } from "@/modules/videos/discard";
import { syncVideo } from "@/modules/videos/sync";

const fields = z.object({
  title: z.string().trim().min(1, "Give the class a title.").max(150),
  description: z.string().trim().max(2000),
  startsAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Choose a date and time."),
  durationMinutes: z.coerce
    .number("Enter the length in minutes.")
    .int()
    .min(15, "A class is at least 15 minutes.")
    .max(480, "A class can be at most 480 minutes."),
  meetingUrl: z
    .url({
      protocol: /^https?$/,
      error: "Enter the full meeting link, starting with https://",
    })
    .max(2000),
});

/** The form's date and time is in Nigerian time (UTC+1). */
const fromLagos = (local: string) => new Date(`${local}:00+01:00`);

function parse(form: FormData) {
  const parsed = fields.safeParse({
    title: form.get("title") ?? "",
    description: form.get("description") ?? "",
    startsAt: form.get("startsAt") ?? "",
    durationMinutes: form.get("durationMinutes") ?? "",
    meetingUrl: String(form.get("meetingUrl") ?? "").trim(),
  });
  if (!parsed.success)
    return { error: parsed.error.issues[0].message } as const;
  const startsAt = fromLagos(parsed.data.startsAt);
  if (Number.isNaN(startsAt.getTime()))
    return { error: "Choose a date and time." } as const;
  return { data: { ...parsed.data, startsAt } } as const;
}

async function ownClass(classId: string) {
  const found = await db.liveClass.findUnique({
    where: { id: classId },
    include: { recording: true },
  });
  if (!found) throw new Error("That class no longer exists.");
  await assertCanEditCurriculum(found.courseId);
  return found;
}

export async function createLiveClass(
  courseId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  await assertCanEditCurriculum(courseId);
  const course = await db.course.findUnique({ where: { id: courseId } });
  if (!course) return { error: "That course no longer exists." };
  const result = parse(form);
  if ("error" in result) return { error: result.error };
  if (result.data.startsAt.getTime() <= Date.now())
    return { error: "Choose a time in the future." };
  await db.liveClass.create({ data: { courseId, ...result.data } });
  revalidatePath("/", "layout");
  return { message: "Class scheduled." };
}

export async function updateLiveClass(
  classId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const current = await ownClass(classId);
  if (current.status === "CANCELLED")
    return { error: "This class was cancelled." };
  const result = parse(form);
  if ("error" in result) return { error: result.error };
  if (
    result.data.startsAt.getTime() !== current.startsAt.getTime() &&
    result.data.startsAt.getTime() <= Date.now()
  )
    return { error: "Choose a time in the future." };
  await db.liveClass.update({ where: { id: classId }, data: result.data });
  revalidatePath("/", "layout");
  return { message: "Class updated." };
}

export async function cancelLiveClass(classId: string): Promise<ActionState> {
  const current = await ownClass(classId);
  if (current.status === "CANCELLED") return {};
  await db.liveClass.update({
    where: { id: classId },
    data: { status: "CANCELLED" },
  });
  revalidatePath("/", "layout");
  return {};
}

export async function deleteLiveClass(classId: string): Promise<ActionState> {
  const current = await ownClass(classId);
  await db.liveClass.delete({ where: { id: classId } });
  if (current.recording) await discardVideoFiles([current.recording]);
  revalidatePath("/", "layout");
  return {};
}

// ---- the recording (staff upload it to Mux after the class)

export async function startRecording(
  classId: string,
): Promise<{ url: string } | { error: string }> {
  const current = await ownClass(classId);
  const provider = getProvider("MUX");
  const reason = provider.unavailableReason();
  if (reason) return { error: `Video uploads aren't available: ${reason}.` };
  // A class holds one recording. A new upload replaces the old one.
  const old = current.recording;
  if (old) await db.video.delete({ where: { id: old.id } });
  const created = await db.video.create({
    data: {
      liveClassId: classId,
      provider: "MUX",
      title: `Recording: ${current.title}`,
      position: 1,
      required: false,
    },
  });
  if (old) await discardVideoFiles([old]);
  let upload;
  try {
    upload = await provider.createUpload(created);
  } catch (error) {
    await db.video.delete({ where: { id: created.id } });
    console.error("Could not start a recording upload:", error);
    return {
      error:
        error instanceof MuxError
          ? error.friendly
          : "We couldn't start the upload. Try again in a moment.",
    };
  }
  await db.video.update({
    where: { id: created.id },
    data: { status: "UPLOADING", providerData: upload.data as object },
  });
  revalidatePath("/", "layout");
  return { url: upload.uploadUrl };
}

export async function refreshRecording(classId: string): Promise<ActionState> {
  const current = await ownClass(classId);
  if (!current.recording) return {};
  try {
    await syncVideo(current.recording.id);
  } catch (error) {
    console.error("Could not check a class recording:", error);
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

export async function removeRecording(classId: string): Promise<ActionState> {
  const current = await ownClass(classId);
  if (!current.recording) return {};
  await db.video.delete({ where: { id: current.recording.id } });
  await discardVideoFiles([current.recording]);
  revalidatePath("/", "layout");
  return {};
}
