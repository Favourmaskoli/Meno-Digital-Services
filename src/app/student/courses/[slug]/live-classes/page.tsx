import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { VideoPlayer } from "@/components/video-player";
import { requireRole } from "@/modules/auth/guards";
import { isActive } from "@/modules/enrollments/access";
import { getEnrolledCourse } from "@/modules/enrollments/queries";
import {
  classPhase,
  joinEarlyMinutes,
  listClassesForStudent,
  liveZone,
} from "@/modules/live-classes/queries";
import { playbackFor } from "@/modules/videos/queries";

const when = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: liveZone,
});

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requireRole("STUDENT");
  const { slug } = await params;
  const enrollment = await getEnrolledCourse(user.id, slug);
  if (!enrollment || !isActive(enrollment)) notFound();

  const classes = await listClassesForStudent(enrollment.courseId);
  const upcoming = classes.filter(
    (c) => c.status === "SCHEDULED" && classPhase(c) !== "over",
  );
  const past = classes
    .filter((c) => c.status === "SCHEDULED" && classPhase(c) === "over")
    .reverse();
  const cancelled = classes.filter(
    (c) => c.status === "CANCELLED" && classPhase(c) !== "over",
  );

  return (
    <DashboardShell title="Live classes" name={user.name}>
      <Link href={`/student/courses/${slug}`} className="text-sm underline">
        Back to {enrollment.course.title}
      </Link>
      <p className="text-sm text-slate-600">
        Times are in Nigerian time (WAT).
      </p>

      <section className="space-y-3" data-upcoming-classes>
        <h2 className="font-semibold">Coming up</h2>
        {upcoming.length === 0 && (
          <p className="text-sm text-slate-600">
            No live classes are scheduled right now.
          </p>
        )}
        {upcoming.map((c) => {
          const phase = classPhase(c);
          return (
            <div
              key={c.id}
              className="panel space-y-2"
              data-live-class={c.title}
            >
              <p className="font-semibold">{c.title}</p>
              <p className="text-sm">
                {when.format(c.startsAt)} WAT, {c.durationMinutes} minutes
              </p>
              {c.description && (
                <p className="text-sm whitespace-pre-line">{c.description}</p>
              )}
              {phase === "open" ? (
                <a
                  href={c.meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-small"
                  data-join
                >
                  Join class
                </a>
              ) : (
                <p className="text-sm text-slate-600" data-join-later>
                  The link appears {joinEarlyMinutes} minutes before the class
                  starts.
                </p>
              )}
            </div>
          );
        })}
        {cancelled.map((c) => (
          <p key={c.id} className="text-sm text-slate-600" data-cancelled-class>
            {c.title} on {when.format(c.startsAt)} WAT was cancelled.
          </p>
        ))}
      </section>

      <section className="space-y-3" data-past-classes>
        <h2 className="font-semibold">Recordings</h2>
        {past.length === 0 && (
          <p className="text-sm text-slate-600">
            No classes have finished yet.
          </p>
        )}
        {past.map((c) => {
          const source =
            c.recording?.status === "READY"
              ? playbackFor(c.recording, enrollment.expiresAt)
              : null;
          return (
            <div
              key={c.id}
              className="panel space-y-2"
              data-past-class={c.title}
            >
              <p className="font-semibold">{c.title}</p>
              <p className="text-sm text-slate-600">
                {when.format(c.startsAt)} WAT
              </p>
              {source ? (
                <VideoPlayer source={source} title={c.title} />
              ) : (
                <p className="text-sm text-slate-600" data-no-recording>
                  The recording is not available yet.
                </p>
              )}
            </div>
          );
        })}
      </section>
    </DashboardShell>
  );
}
