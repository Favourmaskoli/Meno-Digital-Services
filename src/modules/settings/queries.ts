import "server-only";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

export type Settings = {
  weeklyVideoMaxMinutes: number;
  grandVideoMaxMinutes: number;
  videoRetentionMonths: number;
  retentionWarningDays: number;
};

export const settingDefaults: Settings = {
  weeklyVideoMaxMinutes: 10,
  grandVideoMaxMinutes: 20,
  videoRetentionMonths: 12,
  retentionWarningDays: 30,
};

export async function getSettings(): Promise<Settings> {
  const row = await db.appSetting.findUnique({ where: { id: "main" } });
  return row
    ? {
        weeklyVideoMaxMinutes: row.weeklyVideoMaxMinutes,
        grandVideoMaxMinutes: row.grandVideoMaxMinutes,
        videoRetentionMonths: row.videoRetentionMonths,
        retentionWarningDays: row.retentionWarningDays,
      }
    : settingDefaults;
}

export type VideoKind = "weekly" | "grand";

/**
 * Longest student video allowed, in seconds.
 * MAX_STUDENT_VIDEO_SECONDS in the environment, if set, overrides the admin settings
 * for both kinds. Leave it unset to let admins decide.
 */
export async function maxVideoSeconds(kind: VideoKind): Promise<number> {
  if (env.MAX_STUDENT_VIDEO_SECONDS) return env.MAX_STUDENT_VIDEO_SECONDS;
  const s = await getSettings();
  return (
    (kind === "grand" ? s.grandVideoMaxMinutes : s.weeklyVideoMaxMinutes) * 60
  );
}
