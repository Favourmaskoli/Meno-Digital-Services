import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { VideoPlayer } from "@/components/video-player";
import { DashboardShell } from "@/components/dashboard-shell";
import { ActionButton, ActionForm } from "@/components/forms";
import { db } from "@/lib/db";
import { auth } from "@/modules/auth/server";
import { formatDuration } from "@/modules/courses/format";
import {
  addProject,
  deleteProject,
  reviewProject,
  updateProject,
} from "@/modules/projects/actions";
import { saveRubric, resetRubric } from "@/modules/projects/video-actions";
import { isCustomRubric, rubricFor } from "@/modules/projects/rubric";
import { playbackFor } from "@/modules/videos/queries";
import {
  listProjectsForStaff,
  weeksWithoutProjects,
} from "@/modules/projects/queries";

type Value = {
  weekNumber: number;
  title: string;
  description: string;
  objectives: string;
  instructions: string;
  deliverables: string;
  submissionRequirements: string;
  dueAfterDays: number;
  required: boolean;
  requireVideo: boolean;
};

function ProjectFields({ weeks, value }: { weeks: number; value?: Value }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="field">
          <span>Week</span>
          <select name="weekNumber" defaultValue={value?.weekNumber ?? 1}>
            {Array.from({ length: weeks }, (_, i) => (
              <option key={i} value={i + 1}>
                Week {i + 1}
              </option>
            ))}
          </select>
        </label>
        <label className="field sm:col-span-2">
          <span>Project title</span>
          <input name="title" required defaultValue={value?.title} />
        </label>
      </div>
      <label className="field">
        <span>Description</span>
        <textarea
          name="description"
          rows={3}
          required
          defaultValue={value?.description}
        />
      </label>
      <label className="field">
        <span>Learning objectives</span>
        <textarea
          name="objectives"
          rows={3}
          required
          defaultValue={value?.objectives}
        />
      </label>
      <label className="field">
        <span>Instructions</span>
        <textarea
          name="instructions"
          rows={4}
          required
          defaultValue={value?.instructions}
        />
      </label>
      <label className="field">
        <span>Expected deliverables</span>
        <textarea
          name="deliverables"
          rows={3}
          required
          defaultValue={value?.deliverables}
        />
      </label>
      <label className="field">
        <span>Submission requirements</span>
        <textarea
          name="submissionRequirements"
          rows={2}
          required
          defaultValue={value?.submissionRequirements}
        />
      </label>
      <label className="field max-w-72">
        <span>
          Due this many days after the student joins (blank = end of the week)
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
          name="required"
          defaultChecked={value?.required ?? true}
        />
        Required for the certificate
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="requireVideo"
          defaultChecked={value?.requireVideo ?? false}
        />
        Students must upload a video presentation
      </label>
    </>
  );
}

const statusLabels = {
  SUBMITTED: "Waiting for review",
  PASSED: "Approved",
  NEEDS_WORK: "Revisions requested",
};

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

  const [projects, missing, rubric, custom] = await Promise.all([
    listProjectsForStaff(id),
    weeksWithoutProjects(id, course.durationWeeks),
    rubricFor(id),
    isCustomRubric(id),
  ]);

  return (
    <DashboardShell title={`${course.title}: weekly projects`} name={user.name}>
      <div className="flex flex-wrap gap-4 text-sm">
        <Link
          href={isAdmin ? `/admin/courses/${id}` : `/instructor/courses/${id}`}
          className="underline"
        >
          Back to the course
        </Link>
        <Link href={`/teach/courses/${id}`} className="underline">
          Assignments and final assessment
        </Link>
        <Link href={`/teach/courses/${id}/grand-project`} className="underline">
          Grand Project and defences
        </Link>
        <Link href={`/teach/courses/${id}/live-classes`} className="underline">
          Live classes
        </Link>
      </div>
      <p className="text-slate-600">
        This course runs for {formatDuration(course.durationWeeks)}, so it needs
        at least one project in each week.{" "}
        {course.requireProjects
          ? "Students must pass the required projects to earn the certificate."
          : "Projects are not required for the certificate."}
      </p>
      {missing.length > 0 ? (
        <p
          className="panel !border-amber-300 !bg-amber-50 text-sm"
          data-missing-weeks
        >
          Still needs a project: week {missing.join(", ")}. The course
          can&apos;t be published until every week has one.
        </p>
      ) : (
        <p className="panel !border-green-300 !bg-green-50 text-sm">
          Every week has a project.
        </p>
      )}

      <details className="panel" data-rubric>
        <summary className="cursor-pointer font-medium">
          Scoring rubric ({custom ? "custom" : "default"}, {rubric.length}{" "}
          lines, {rubric.reduce((n, l) => n + l.maxPoints, 0)} points)
        </summary>
        <p className="mt-2 text-sm text-slate-600">
          Reviewers give each line a mark. The lines must add up to 100 points.
          Changes apply to reviews from now on; marks already given keep their
          original wording.
        </p>
        <ActionForm
          action={saveRubric.bind(null, id)}
          submit="Save rubric"
          className="mt-3 space-y-3"
        >
          {Array.from({ length: 10 }, (_, i) => rubric[i]).map((line, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-6">
              <label className="field sm:col-span-2">
                <span>Line {i + 1}</span>
                <input name={`name-${i}`} defaultValue={line?.name} />
              </label>
              <label className="field">
                <span>Points</span>
                <input
                  name={`points-${i}`}
                  type="number"
                  min={1}
                  max={100}
                  defaultValue={line?.maxPoints}
                />
              </label>
              <label className="field sm:col-span-3">
                <span>What it looks for</span>
                <input
                  name={`description-${i}`}
                  defaultValue={line?.description}
                />
              </label>
            </div>
          ))}
        </ActionForm>
        {custom && (
          <div className="mt-3">
            <ActionButton
              className="btn btn-outline btn-small"
              confirm="Go back to the default rubric?"
              action={resetRubric.bind(null, id)}
            >
              Use the default rubric
            </ActionButton>
          </div>
        )}
      </details>

      {Array.from({ length: course.durationWeeks }, (_, i) => i + 1).map(
        (week) => (
          <section key={week} className="space-y-3" data-week={week}>
            <h2 className="text-xl font-semibold">Week {week}</h2>
            {projects
              .filter((p) => p.weekNumber === week)
              .map((p) => (
                <div
                  key={p.id}
                  className="panel space-y-4"
                  data-project={p.title}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold">
                      {p.title}
                      {!p.required && (
                        <span className="ml-2 text-sm font-normal text-slate-500">
                          (optional)
                        </span>
                      )}
                    </h3>
                    <ActionButton
                      className="btn btn-outline btn-small"
                      confirm={`Delete "${p.title}"? Students' work and feedback for it will also be deleted. This can't be undone.`}
                      action={deleteProject.bind(null, p.id)}
                    >
                      Delete
                    </ActionButton>
                  </div>
                  <p className="text-sm text-slate-600">
                    Due {p.dueAfterDays} days after the student joins
                  </p>
                  <details>
                    <summary className="cursor-pointer text-sm text-slate-600">
                      Edit project
                    </summary>
                    <ActionForm
                      action={updateProject.bind(null, p.id)}
                      submit="Save project"
                      className="mt-3 space-y-3"
                    >
                      <ProjectFields weeks={course.durationWeeks} value={p} />
                    </ActionForm>
                  </details>
                  {p.submissions.length === 0 && (
                    <p className="text-sm text-slate-600">
                      No student work yet.
                    </p>
                  )}
                  {p.submissions.map((s) => (
                    <details
                      key={s.id}
                      className="rounded-lg border border-slate-200 p-3"
                      data-project-submission={s.user.email}
                    >
                      <summary className="cursor-pointer text-sm">
                        <span className="font-medium">{s.user.name}</span>:{" "}
                        {statusLabels[s.status]}
                        {s.scorePercent !== null && ` (${s.scorePercent}%)`}
                        {s.attempts > 1 && `, attempt ${s.attempts}`}
                      </summary>
                      <div className="mt-3 space-y-3">
                        {s.video?.status === "READY" &&
                          (() => {
                            const source = playbackFor(s.video, null);
                            return source ? (
                              <VideoPlayer
                                source={source}
                                title={`${s.user.name}: ${p.title}`}
                              />
                            ) : null;
                          })()}
                        {p.requireVideo && s.video?.status !== "READY" && (
                          <p className="text-sm text-amber-800">
                            No ready video on this submission.
                          </p>
                        )}
                        {s.text && (
                          <p className="text-sm whitespace-pre-line">
                            {s.text}
                          </p>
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
                          action={reviewProject.bind(
                            null,
                            s.id,
                            s.submittedAt.toISOString(),
                          )}
                          submit="Save review"
                        >
                          {rubric.map((line, i) => {
                            const old = s.scores[i];
                            return (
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
                                    defaultValue={old?.points}
                                  />
                                </label>
                                <label className="field sm:col-span-5">
                                  <span>Comment (optional)</span>
                                  <input
                                    name={`comment-${i}`}
                                    defaultValue={old?.comment}
                                  />
                                </label>
                              </div>
                            );
                          })}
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
                              <option value="NEEDS_WORK">
                                Request revisions
                              </option>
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
                  ))}
                </div>
              ))}
          </section>
        ),
      )}

      <details className="panel">
        <summary className="cursor-pointer text-sm font-medium">
          Add a project
        </summary>
        <ActionForm
          action={addProject.bind(null, id)}
          submit="Add project"
          className="mt-3 space-y-3"
        >
          <ProjectFields weeks={course.durationWeeks} />
        </ActionForm>
      </details>
    </DashboardShell>
  );
}
