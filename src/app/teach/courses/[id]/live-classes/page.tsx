import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { ActionButton, ActionForm } from "@/components/forms";
import { ProjectVideo } from "@/components/project-video";
import { db } from "@/lib/db";
import { auth } from "@/modules/auth/server";
import {
  cancelLiveClass,
  createLiveClass,
  deleteLiveClass,
  refreshRecording,
  removeRecording,
  startRecording,
  updateLiveClass,
} from "@/modules/live-classes/actions";
import {
  classPhase,
  listClassesForStaff,
  liveZone,
} from "@/modules/live-classes/queries";
import { playbackFor } from "@/modules/videos/queries";

const when = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: liveZone,
});
/** For a datetime-local box, which is in Nigerian time (UTC+1). */
const lagosInput = (d: Date) =>
  new Date(d.getTime() + 3_600_000).toISOString().slice(0, 16);

function ClassFields({
  value,
}: {
  value?: {
    title: string;
    description: string;
    startsAt: Date;
    durationMinutes: number;
    meetingUrl: string;
  };
}) {
  return (
    <>
      <label className="field">
        <span>Title</span>
        <input name="title" required defaultValue={value?.title} />
      </label>
      <label className="field">
        <span>What the class covers (optional)</span>
        <textarea
          name="description"
          rows={2}
          defaultValue={value?.description}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="field">
          <span>Date and time (Nigerian time)</span>
          <input
            name="startsAt"
            type="datetime-local"
            required
            defaultValue={value ? lagosInput(value.startsAt) : undefined}
          />
        </label>
        <label className="field">
          <span>Length (minutes)</span>
          <input
            name="durationMinutes"
            type="number"
            min={15}
            max={480}
            required
            defaultValue={value?.durationMinutes ?? 60}
          />
        </label>
        <label className="field">
          <span>Meeting link</span>
          <input
            name="meetingUrl"
            type="url"
            placeholder="https://"
            required
            defaultValue={value?.meetingUrl}
          />
        </label>
      </div>
    </>
  );
}

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const { user } = session;
  const { id } = await params;
  const isAdmin = user.role === "ADMIN";
  const course = await db.course.findFirst({
    where: {
      id,
      ...(isAdmin ? {} : { instructors: { some: { userId: user.id } } }),
    },
  });
  if (!course || (!isAdmin && user.role !== "INSTRUCTOR")) notFound();

  const classes = await listClassesForStaff(id);

  return (
    <DashboardShell title={`${course.title}: live classes`} name={user.name}>
      <Link
        href={`/teach/courses/${id}/projects`}
        className="text-sm underline"
      >
        Back to projects
      </Link>
      <section className="panel space-y-3" data-class-form>
        <h2 className="font-semibold">Schedule a live class</h2>
        <p className="text-sm text-slate-600">
          Times are in Nigerian time (WAT). Paste a meeting link from Google
          Meet, Zoom or similar. Students see the link 15 minutes before the
          class starts. After the class, upload the recording here so students
          can watch it again.
        </p>
        <ActionForm
          action={createLiveClass.bind(null, id)}
          submit="Schedule class"
        >
          <ClassFields />
        </ActionForm>
      </section>

      <section className="space-y-3" data-classes>
        {classes.length === 0 && (
          <p className="text-sm text-slate-600">No live classes yet.</p>
        )}
        {classes.map((c) => {
          const phase = classPhase(c);
          const rec = c.recording;
          return (
            <div key={c.id} className="panel space-y-3" data-class={c.title}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  {c.title}: {when.format(c.startsAt)} WAT
                </p>
                <p className="text-sm" data-class-status>
                  {c.status === "CANCELLED"
                    ? "Cancelled"
                    : phase === "over"
                      ? "Finished"
                      : phase === "open"
                        ? "Open now"
                        : "Scheduled"}
                </p>
              </div>
              <p className="text-sm break-all">
                <a
                  href={c.meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  {c.meetingUrl}
                </a>
                . {c.durationMinutes} minutes.
              </p>
              {c.description && (
                <p className="text-sm whitespace-pre-line">{c.description}</p>
              )}
              <div className="flex flex-wrap gap-2">
                {c.status === "SCHEDULED" && phase !== "over" && (
                  <ActionButton
                    className="btn btn-outline btn-small"
                    confirm="Cancel this class? Students will see that it was cancelled."
                    action={cancelLiveClass.bind(null, c.id)}
                  >
                    Cancel class
                  </ActionButton>
                )}
                <ActionButton
                  className="btn btn-outline btn-small"
                  confirm="Delete this class and its recording? This cannot be undone."
                  action={deleteLiveClass.bind(null, c.id)}
                >
                  Delete class
                </ActionButton>
              </div>
              {c.status === "SCHEDULED" && (
                <details>
                  <summary className="cursor-pointer text-sm text-slate-600">
                    Change details
                  </summary>
                  <ActionForm
                    action={updateLiveClass.bind(null, c.id)}
                    submit="Save changes"
                    className="mt-2 space-y-3"
                  >
                    <ClassFields value={c} />
                  </ActionForm>
                </details>
              )}
              {c.status === "SCHEDULED" && phase === "over" && (
                <ProjectVideo
                  start={startRecording.bind(null, c.id)}
                  refresh={refreshRecording.bind(null, c.id)}
                  remove={removeRecording.bind(null, c.id)}
                  title={c.title}
                  status={rec?.status ?? "NONE"}
                  errorMessage={rec?.errorMessage ?? ""}
                  source={
                    rec?.status === "READY" ? playbackFor(rec, null) : null
                  }
                  locked={false}
                  required={false}
                  heading="Class recording"
                  hint="Upload the recording once the class has ended. Students can watch it as soon as it shows as ready."
                />
              )}
            </div>
          );
        })}
      </section>
    </DashboardShell>
  );
}
