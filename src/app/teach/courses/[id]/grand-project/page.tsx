import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { ActionButton, ActionForm } from "@/components/forms";
import { VideoPlayer } from "@/components/video-player";
import { db } from "@/lib/db";
import { auth } from "@/modules/auth/server";
import {
  cancelDefence,
  markNoShow,
  scheduleDefence,
  submitAssessment,
  updateDefence,
} from "@/modules/grand-project/defence-actions";
import {
  defencePassPercent,
  defenceRubric,
  defenceZone,
} from "@/modules/grand-project/defence-rubric";
import {
  deleteGrandProject,
  reviewGrandProject,
  saveGrandProject,
} from "@/modules/grand-project/actions";
import {
  getGrandProject,
  isPastDate,
  listAssessorChoices,
  listDefenceCandidates,
  listDefencesForStaff,
  listGrandSubmissionsForStaff,
} from "@/modules/grand-project/queries";
import { playbackFor } from "@/modules/videos/queries";

const when = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: defenceZone,
});
/** For a datetime-local box, which is in Nigerian time (UTC+1). */
const lagosInput = (d: Date) =>
  new Date(d.getTime() + 3_600_000).toISOString().slice(0, 16);

const statusLabels = {
  SUBMITTED: "Waiting for review",
  PASSED: "Approved",
  NEEDS_WORK: "Revisions requested",
};
const defenceLabels = {
  SCHEDULED: "Scheduled",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "Did not attend",
};

type Project = {
  title: string;
  description: string;
  objectives: string;
  instructions: string;
  deliverables: string;
  submissionRequirements: string;
  requireVideo: boolean;
  dueAfterDays: number;
};

function ProjectFields({ value }: { value?: Project }) {
  const area = (name: keyof Project, label: string, rows: number) => (
    <label className="field">
      <span>{label}</span>
      <textarea
        name={name}
        rows={rows}
        required
        defaultValue={value?.[name] as string}
      />
    </label>
  );
  return (
    <>
      <label className="field">
        <span>Title</span>
        <input name="title" required defaultValue={value?.title} />
      </label>
      {area("description", "Description", 3)}
      {area("objectives", "Learning objectives", 3)}
      {area("instructions", "Instructions", 4)}
      {area("deliverables", "Expected deliverables", 3)}
      {area("submissionRequirements", "Submission requirements", 2)}
      <label className="field max-w-72">
        <span>
          Due this many days after the student joins (blank = two weeks after
          the last week)
        </span>
        <input
          name="dueAfterDays"
          type="number"
          min={1}
          defaultValue={value?.dueAfterDays}
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="requireVideo"
          defaultChecked={value?.requireVideo ?? true}
        />
        Students must upload a video presentation
      </label>
    </>
  );
}

function DefenceFields({
  value,
}: {
  value?: {
    scheduledAt: Date;
    durationMinutes: number;
    meetingUrl: string;
    notes: string;
  };
}) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="field">
          <span>Date and time (Nigerian time)</span>
          <input
            name="scheduledAt"
            type="datetime-local"
            required
            defaultValue={value ? lagosInput(value.scheduledAt) : undefined}
          />
        </label>
        <label className="field">
          <span>Length (minutes)</span>
          <input
            name="durationMinutes"
            type="number"
            min={10}
            max={240}
            required
            defaultValue={value?.durationMinutes ?? 30}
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
      <label className="field">
        <span>Notes for the student (optional)</span>
        <input name="notes" defaultValue={value?.notes} />
      </label>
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

  const grand = await getGrandProject(id);
  const [submissions, defences, assessors, candidates] = grand
    ? await Promise.all([
        listGrandSubmissionsForStaff(grand.id),
        listDefencesForStaff(id),
        listAssessorChoices(id),
        listDefenceCandidates(grand.id),
      ])
    : [[], [], [], []];

  return (
    <DashboardShell title={`${course.title}: Grand Project`} name={user.name}>
      <div className="flex flex-wrap gap-4 text-sm">
        <Link
          href={isAdmin ? `/admin/courses/${id}` : `/instructor/courses/${id}`}
          className="underline"
        >
          Back to the course
        </Link>
        <Link href={`/teach/courses/${id}/projects`} className="underline">
          Weekly projects
        </Link>
      </div>
      <p className="text-slate-600" data-grand-status>
        Grand Project for the certificate:{" "}
        {course.requireGrandProject ? "required" : "not required"}. Defence:{" "}
        {course.requireDefence ? "required" : "not required"}.
        {isAdmin
          ? " Admins change these on the course settings."
          : " An admin changes these on the course settings."}{" "}
        A requirement counts for students who joined after the Grand Project was
        created.
      </p>

      <section className="panel space-y-3" data-grand-form>
        <h2 className="font-semibold">
          {grand ? "The Grand Project" : "Create the Grand Project"}
        </h2>
        <ActionForm
          action={saveGrandProject.bind(null, id)}
          submit={grand ? "Save Grand Project" : "Create Grand Project"}
          className="space-y-3"
        >
          <ProjectFields value={grand ?? undefined} />
        </ActionForm>
        {grand && (
          <ActionButton
            className="btn btn-outline btn-small"
            confirm="Delete the Grand Project? Student work, videos and the video files will be deleted. This can't be undone."
            action={deleteGrandProject.bind(null, id)}
          >
            Delete Grand Project
          </ActionButton>
        )}
      </section>

      {grand && (
        <>
          <section className="space-y-3" data-grand-submissions>
            <h2 className="text-xl font-semibold">Student work</h2>
            {submissions.length === 0 && (
              <p className="text-sm text-slate-600">Nothing handed in yet.</p>
            )}
            {submissions.map((s) => {
              const source =
                s.video?.status === "READY" ? playbackFor(s.video, null) : null;
              return (
                <details
                  key={s.id}
                  className="panel"
                  data-grand-submission={s.user.email}
                >
                  <summary className="cursor-pointer text-sm">
                    <span className="font-medium">{s.user.name}</span>:{" "}
                    {statusLabels[s.status]}
                    {s.attempts > 1 && `, attempt ${s.attempts}`}
                  </summary>
                  <div className="mt-3 space-y-3">
                    {source && (
                      <VideoPlayer
                        source={source}
                        title={`${s.user.name}: ${grand.title}`}
                      />
                    )}
                    {s.text && (
                      <p className="text-sm whitespace-pre-line">{s.text}</p>
                    )}
                    {s.link && (
                      <p className="text-sm break-all">
                        <a
                          href={s.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline"
                        >
                          {s.link}
                        </a>
                      </p>
                    )}
                    <ActionForm
                      action={reviewGrandProject.bind(
                        null,
                        s.id,
                        s.submittedAt.toISOString(),
                      )}
                      submit="Save review"
                    >
                      <label className="field">
                        <span>Decision</span>
                        <select
                          name="status"
                          defaultValue={
                            s.status === "SUBMITTED" ? "" : s.status
                          }
                        >
                          <option value="" disabled>
                            Choose a decision
                          </option>
                          <option value="PASSED">Approve</option>
                          <option value="NEEDS_WORK">Request revisions</option>
                        </select>
                      </label>
                      <label className="field">
                        <span>Feedback for the student</span>
                        <textarea
                          name="feedback"
                          rows={3}
                          defaultValue={s.feedback}
                        />
                      </label>
                    </ActionForm>
                  </div>
                </details>
              );
            })}
          </section>

          <section className="space-y-3" data-defences>
            <h2 className="text-xl font-semibold">Defences</h2>
            <p className="text-sm text-slate-600">
              Times are in Nigerian time (WAT). Paste a meeting link from Google
              Meet, Zoom or similar. The average of the assessors&apos; totals
              must reach {defencePassPercent}% to pass.
            </p>
            <details className="panel">
              <summary className="cursor-pointer text-sm font-medium">
                Schedule a defence
              </summary>
              {candidates.length === 0 ? (
                <p className="mt-2 text-sm text-slate-600">
                  No student has handed in their Grand Project yet.
                </p>
              ) : (
                <ActionForm
                  action={scheduleDefence.bind(null, id)}
                  submit="Schedule defence"
                  className="mt-3 space-y-3"
                >
                  <label className="field">
                    <span>Student</span>
                    <select name="studentId" required defaultValue="">
                      <option value="" disabled>
                        Choose a student
                      </option>
                      {candidates.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.email})
                        </option>
                      ))}
                    </select>
                  </label>
                  <DefenceFields />
                  <fieldset className="space-y-1">
                    <legend className="text-sm font-medium">Assessors</legend>
                    {assessors.map((a) => (
                      <label
                        key={a.id}
                        className="flex items-center gap-2 text-sm"
                      >
                        <input type="checkbox" name="assessor" value={a.id} />
                        {a.name} ({a.role === "ADMIN" ? "admin" : "instructor"})
                      </label>
                    ))}
                  </fieldset>
                </ActionForm>
              )}
            </details>

            {defences.length === 0 && (
              <p className="text-sm text-slate-600">No defences yet.</p>
            )}
            {defences.map((d) => {
              const mine = d.assessors.some((a) => a.userId === user.id);
              const done = d.assessments.some((a) => a.assessorId === user.id);
              const canMark =
                mine &&
                !done &&
                d.status === "SCHEDULED" &&
                isPastDate(d.scheduledAt);
              return (
                <div
                  key={d.id}
                  className="panel space-y-3"
                  data-defence={d.user.email}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      {d.user.name}: {when.format(d.scheduledAt)} WAT
                    </p>
                    <p className="text-sm" data-defence-status>
                      {defenceLabels[d.status]}
                      {d.outcome &&
                        `, ${d.outcome === "PASSED" ? "passed" : "not passed"} (${d.scorePercent}%)`}
                    </p>
                  </div>
                  <p className="text-sm break-all">
                    <a
                      href={d.meetingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      {d.meetingUrl}
                    </a>
                    . {d.durationMinutes} minutes. Assessors:{" "}
                    {d.assessors.map((a) => a.user.name).join(", ")}.
                  </p>
                  {d.status === "SCHEDULED" && (
                    <div className="flex flex-wrap gap-2">
                      <ActionButton
                        className="btn btn-outline btn-small"
                        confirm="Cancel this defence?"
                        action={cancelDefence.bind(null, d.id)}
                      >
                        Cancel defence
                      </ActionButton>
                      <ActionButton
                        className="btn btn-outline btn-small"
                        confirm="Mark the student as not attending?"
                        action={markNoShow.bind(null, d.id)}
                      >
                        Student did not attend
                      </ActionButton>
                    </div>
                  )}
                  {d.status === "SCHEDULED" && (
                    <details>
                      <summary className="cursor-pointer text-sm text-slate-600">
                        Change time or link
                      </summary>
                      <ActionForm
                        action={updateDefence.bind(null, d.id)}
                        submit="Save changes"
                        className="mt-2 space-y-3"
                      >
                        <DefenceFields value={d} />
                      </ActionForm>
                    </details>
                  )}
                  {d.assessments.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-lg border border-slate-200 p-3 text-sm"
                      data-assessment={a.assessor.name}
                    >
                      <p className="font-medium">
                        {a.assessor.name}: {a.scorePercent}%
                      </p>
                      <ul className="mt-1 text-slate-600">
                        {a.scores.map((sc) => (
                          <li key={sc.id}>
                            {sc.criterion}: {sc.points} / {sc.maxPoints}
                            {sc.comment && `. ${sc.comment}`}
                          </li>
                        ))}
                      </ul>
                      {a.comment && <p className="mt-1">{a.comment}</p>}
                    </div>
                  ))}
                  {mine && !done && d.status === "SCHEDULED" && !canMark && (
                    <p className="text-sm text-slate-600">
                      You can mark this defence once it starts.
                    </p>
                  )}
                  {canMark && (
                    <ActionForm
                      action={submitAssessment.bind(null, d.id)}
                      submit="Save my marks"
                      className="space-y-3"
                    >
                      <p className="text-sm font-medium">Your marks</p>
                      {defenceRubric.map((line, i) => (
                        <div
                          key={line.name}
                          className="grid gap-2 sm:grid-cols-6"
                        >
                          <label className="field">
                            <span>
                              {line.name} (0 to {line.maxPoints})
                            </span>
                            <input
                              name={`score-${i}`}
                              type="number"
                              min={0}
                              max={line.maxPoints}
                              required
                            />
                          </label>
                          <label className="field sm:col-span-5">
                            <span>Comment (optional)</span>
                            <input name={`comment-${i}`} />
                          </label>
                        </div>
                      ))}
                      <label className="field">
                        <span>Overall comment (optional)</span>
                        <textarea name="comment" rows={2} />
                      </label>
                    </ActionForm>
                  )}
                </div>
              );
            })}
          </section>
        </>
      )}
    </DashboardShell>
  );
}
