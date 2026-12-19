import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { env } from "@/lib/env";
import { requireRole } from "@/modules/auth/guards";
import { ActionButton } from "@/components/forms";
import { deleteVideoNow, setVideoHold } from "@/modules/retention/actions";
import {
  listRetentionItems,
  recentRetentionLog,
} from "@/modules/retention/queries";
import { maxVideoSeconds } from "@/modules/settings/queries";
import { videoUsage } from "@/modules/videos/usage";

const minutes = (seconds: number) => `${Math.round(seconds / 60)} min`;

export default async function Page() {
  const user = await requireRole("ADMIN");
  const [usage, retention, log, settings] = await Promise.all([
    videoUsage(),
    listRetentionItems(),
    recentRetentionLog(),
    Promise.all([maxVideoSeconds("weekly"), maxVideoSeconds("grand")]),
  ]);
  const date = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: "Africa/Lagos",
  });
  const keys = Boolean(env.MUX_TOKEN_ID && env.MUX_TOKEN_SECRET);

  return (
    <DashboardShell title="Video usage" name={user.name}>
      <Link href="/admin" className="text-sm underline">
        Back to courses
      </Link>
      <div className="panel space-y-2 text-sm">
        <p>
          These numbers are counted from our own records of ready videos. Mux is
          a paid service and bills for storing, processing and streaming video.
          Your Mux dashboard (Billing and Usage) is the source for what you
          actually owe, including streaming minutes, which we don&apos;t see
          here.
        </p>
        <p data-mux-status>
          Mux keys: {keys ? "set" : "not set, uploads are off"}. Webhook:{" "}
          {env.MUX_WEBHOOK_SECRET
            ? "on, Mux tells us when videos finish processing"
            : "off, status updates when someone checks the lesson screen"}
          . Student video limits: {Math.round(settings[0] / 60)} min (weekly
          projects), {Math.round(settings[1] / 60)} min (Grand Project). Change
          them in{" "}
          <Link href="/admin/settings" className="underline">
            Settings
          </Link>
          .
        </p>
      </div>
      <section className="panel space-y-2" data-usage-totals>
        <h2 className="font-semibold">Stored videos</h2>
        <p>
          Lesson videos: {usage.lesson.videos} ({minutes(usage.lesson.seconds)})
        </p>
        <p>
          Student videos: {usage.student.videos} (
          {minutes(usage.student.seconds)})
        </p>
        <p data-usage-recordings>
          Live class recordings: {usage.recordings.videos} (
          {minutes(usage.recordings.seconds)})
        </p>
        <p className="text-sm text-slate-600">
          Uploading: {usage.byStatus.UPLOADING ?? 0}. Processing:{" "}
          {usage.byStatus.PROCESSING ?? 0}. Failed:{" "}
          {usage.byStatus.ERRORED ?? 0}.
          {usage.stuck > 0 &&
            ` ${usage.stuck} upload(s) have been waiting over a day and may have been abandoned.`}
        </p>
      </section>
      <section className="panel" data-usage-courses>
        <h2 className="font-semibold">Lesson video by course</h2>
        {usage.perCourse.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No videos yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-200 text-sm">
            {usage.perCourse.map((c) => (
              <li key={c.title} className="flex justify-between gap-2 py-2">
                <span>{c.title}</span>
                <span>
                  {c.videos} video(s), {minutes(c.seconds)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="panel space-y-2" data-retention>
        <h2 className="font-semibold">Student video retention</h2>
        <p className="text-sm text-slate-600">
          Student videos are deleted {retention.months} month(s) after the
          student&apos;s access ends. A daily job does this. Extending a
          student&apos;s access moves the date. Videos on hold are kept.
        </p>
        {retention.items.length === 0 ? (
          <p className="text-sm text-slate-600" data-retention-empty>
            No student videos have a deletion date yet.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200 text-sm">
            {retention.items.map((i) => (
              <li
                key={i.videoId}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
                data-retention-item={i.studentEmail}
              >
                <span>
                  {i.studentName}, {i.courseTitle},{" "}
                  {i.kind === "grand" ? "Grand Project" : "weekly project"}.{" "}
                  {i.hold
                    ? "On hold, will not be deleted."
                    : `Deleted on ${date.format(i.dueAt)}.`}
                </span>
                <span className="flex gap-2">
                  <ActionButton
                    className="btn btn-outline btn-small"
                    action={setVideoHold.bind(null, i.videoId, !i.hold)}
                  >
                    {i.hold ? "Remove hold" : "Keep this video"}
                  </ActionButton>
                  <ActionButton
                    className="btn btn-outline btn-small"
                    confirm="Delete this student video from Mux now? This cannot be undone."
                    action={deleteVideoNow.bind(null, i.videoId)}
                  >
                    Delete now
                  </ActionButton>
                </span>
              </li>
            ))}
          </ul>
        )}
        {log.length > 0 && (
          <div data-retention-log>
            <h3 className="mt-3 text-sm font-medium">Recent deletions</h3>
            <ul className="text-sm text-slate-600">
              {log.map((l) => (
                <li key={l.id}>
                  {date.format(l.createdAt)}: {l.status.toLowerCase()} (
                  {l.reason}). {l.detail}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </DashboardShell>
  );
}
