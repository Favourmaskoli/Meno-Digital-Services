import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { ActionForm } from "@/components/forms";
import { ProjectVideo } from "@/components/project-video";
import { maxVideoSeconds } from "@/modules/settings/queries";
import { playbackFor } from "@/modules/videos/queries";
import { requireRole } from "@/modules/auth/guards";
import { isActive } from "@/modules/enrollments/access";
import { getEnrolledCourse } from "@/modules/enrollments/queries";
import {
  refreshProjectVideo,
  removeProjectVideo,
  startProjectVideo,
} from "@/modules/projects/video-actions";
import { submitProject } from "@/modules/projects/actions";
import { dueDate, listProjectsForStudent } from "@/modules/projects/queries";

const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function Section({ title, body }: { title: string; body: string }) {
  if (!body) return null;
  return (
    <section>
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 text-sm whitespace-pre-line">{body}</p>
    </section>
  );
}

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string; projectId: string }>;
}) {
  const user = await requireRole("STUDENT");
  const { slug, projectId } = await params;
  const enrollment = await getEnrolledCourse(user.id, slug);
  if (!enrollment || !isActive(enrollment)) notFound();

  const projects = await listProjectsForStudent(user.id, enrollment.courseId);
  const project = projects.find((p) => p.id === projectId);
  if (!project) notFound();
  const work = project.submissions[0];
  const passed = work?.status === "PASSED";
  const due = dueDate(enrollment.enrolledAt, project.dueAfterDays);

  return (
    <DashboardShell title={project.title} name={user.name}>
      <Link href={`/student/courses/${slug}`} className="text-sm underline">
        Back to {enrollment.course.title}
      </Link>
      <p className="text-sm text-slate-600">
        Week {project.weekNumber}. Due {date.format(due)}
        {!project.required && " (optional)"}
      </p>
      <div className="panel space-y-4">
        <Section title="About this project" body={project.description} />
        <Section title="What you will learn" body={project.objectives} />
        <Section title="Instructions" body={project.instructions} />
        <Section title="What to hand in" body={project.deliverables} />
        <Section title="How to submit" body={project.submissionRequirements} />
      </div>
      <ProjectVideo
        start={startProjectVideo.bind(null, project.id)}
        refresh={refreshProjectVideo.bind(null, project.id)}
        remove={removeProjectVideo.bind(null, project.id)}
        title={project.title}
        status={work?.video?.status ?? "NONE"}
        errorMessage={work?.video?.errorMessage ?? ""}
        source={
          work?.video?.status === "READY"
            ? playbackFor(work.video, enrollment.expiresAt)
            : null
        }
        locked={passed}
        required={project.requireVideo}
        maxMinutes={Math.round((await maxVideoSeconds("weekly")) / 60)}
      />
      {work?.status === "SUBMITTED" && work.handedInAt && (
        <p className="text-sm">
          Your project is waiting for review. You can still change it until
          it&apos;s reviewed.
        </p>
      )}
      {work?.status === "NEEDS_WORK" && (
        <div className="panel space-y-2 !border-amber-300 !bg-amber-50">
          <p className="font-semibold">Your instructor asked for revisions</p>
          <p className="text-sm whitespace-pre-line">{work.feedback}</p>
        </div>
      )}
      {work && work.scores.length > 0 && work.status !== "SUBMITTED" && (
        <section className="panel space-y-2" data-scores>
          <h2 className="font-semibold">Your score: {work.scorePercent}%</h2>
          <ul className="divide-y divide-slate-200 text-sm">
            {work.scores.map((sc) => (
              <li key={sc.id} className="py-2">
                <div className="flex justify-between gap-2">
                  <span>{sc.criterion}</span>
                  <span>
                    {sc.points} / {sc.maxPoints}
                  </span>
                </div>
                {sc.comment && <p className="text-slate-600">{sc.comment}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {passed ? (
        <div className="panel space-y-3 !border-green-300 !bg-green-50">
          <p className="font-semibold">Your project was approved</p>
          {work.feedback && (
            <p className="text-sm whitespace-pre-line">{work.feedback}</p>
          )}
        </div>
      ) : (
        <ActionForm
          action={submitProject.bind(null, project.id)}
          submit={work?.handedInAt ? "Submit again" : "Submit project"}
        >
          {work && work.attempts > 0 && (
            <p className="text-sm text-slate-600">
              You have submitted {work.attempts} time
              {work.attempts === 1 ? "" : "s"}. You can submit again until it is
              approved.
            </p>
          )}
          <label className="field">
            <span>Describe your work</span>
            <textarea name="text" rows={8} defaultValue={work?.text} />
          </label>
          <label className="field">
            <span>
              Link to your project (optional, e.g. GitHub or your live site)
            </span>
            <input
              name="link"
              type="url"
              placeholder="https://"
              defaultValue={work?.link}
            />
          </label>
        </ActionForm>
      )}
    </DashboardShell>
  );
}
