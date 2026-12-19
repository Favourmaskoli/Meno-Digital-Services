import "server-only";
import { db } from "@/lib/db";

/** Nigerian time, for the date and time boxes and for showing times. */
export const liveZone = "Africa/Lagos";
/** Students get the meeting link this long before a class starts. */
export const joinEarlyMinutes = 15;

const minute = 60_000;
export const endsAt = (c: { startsAt: Date; durationMinutes: number }) =>
  new Date(c.startsAt.getTime() + c.durationMinutes * minute);

/** upcoming = not started, open = students may join now, over = finished. */
export function classPhase(
  c: { startsAt: Date; durationMinutes: number },
  now = new Date(),
): "upcoming" | "open" | "over" {
  if (now >= endsAt(c)) return "over";
  if (now.getTime() >= c.startsAt.getTime() - joinEarlyMinutes * minute)
    return "open";
  return "upcoming";
}

const withRecording = {
  recording: {
    select: {
      id: true,
      provider: true,
      title: true,
      status: true,
      providerData: true,
      errorMessage: true,
      durationSeconds: true,
      ownerId: true,
    },
  },
} as const;

export const listClassesForStaff = (courseId: string) =>
  db.liveClass.findMany({
    where: { courseId },
    orderBy: { startsAt: "desc" },
    include: withRecording,
  });

export const listClassesForStudent = (courseId: string) =>
  db.liveClass.findMany({
    where: { courseId },
    orderBy: { startsAt: "asc" },
    include: withRecording,
  });

/** The next class that hasn't finished and isn't cancelled. */
export async function nextClass(courseId: string) {
  const rows = await db.liveClass.findMany({
    where: { courseId, status: "SCHEDULED" },
    orderBy: { startsAt: "asc" },
    take: 20,
  });
  return rows.find((c) => classPhase(c) !== "over") ?? null;
}

export const isPastDate = (when: Date) => when.getTime() <= Date.now();
