import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { ActionForm } from "@/components/forms";
import { ProjectVideo } from "@/components/project-video";
import { requireRole } from "@/modules/auth/guards";
import { isActive } from "@/modules/enrollments/access";
import { getEnrolledCourse } from "@/modules/enrollments/queries";
import {
  refreshGrandVideo,
  removeGrandVideo,
  startGrandVideo,
  submitGrandProject,
} from "@/modules/grand-project/actions";
import { defenceZone } from "@/modules/grand-project/defence-rubric";
import {
  getGrandProject,
  getOwnGrandSubmission,
  listDefencesForStudent,
} from "@/modules/grand-project/queries";
import { dueDate } from "@/modules/projects/queries";
import { playbackFor } from "@/modules/videos/queries";
import { maxVideoSeconds } from "@/modules/settings/queries";

const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const when = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: defenceZone,
});

const defenceLabels = {
  SCHEDULED: "Scheduled",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "You did not attend",
};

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
  params: Promise<{ slug: string }>;
}) {
  const user = await requireRole("STUDENT");
  const { slug } = await params;
  const enrollment = await getEnrolledCourse(user.id, slug);
  if (!enrollment || !isActive(enrollment)) notFound();
  const grand = await getGrandProject(enrollment.courseId);
  if (!grand) notFound();

  const [work, defences] = await Promise.all([
    getOwnGrandSubmission(grand.id, user.id),
    listDefencesForStudent(user.id, enrollment.courseId),
  ]);
  const passed = work?.status === "PASSED";
  const handedIn = Boolean(work?.handedInAt);
  const due = dueDate(enrollment.enrolledAt, grand.dueAfterDays);

  return (
    <DashboardShell title={grand.title} name={user.name}>
      <Link href={`/student/courses/${slug}`} className="text-sm underline">
        Back to {enrollment.course.title}
      </Link>
      <p className="text-sm text-slate-600">
        Grand Project. Due {day.format(due)}
      </p>
      <div className="panel space-y-4">
        <Section title="About this project" body={grand.description} />
        <Section title="What you will learn" body={grand.objectives} />
        <Section title="Instructions" body={grand.instructions} />
        <Section title="What to hand in" body={grand.deliverables} />
        <Section title="How to submit" body={grand.submissionRequirements} />
      </div>

      <ProjectVideo
        start={startGrandVideo.bind(null, grand.id)}
        refresh={refreshGrandVideo.bind(null, grand.id)}
        remove={removeGrandVideo.bind(null, grand.id)}
        title={grand.title}
        status={work?.video?.status ?? "NONE"}
        errorMessage={work?.video?.errorMessage ?? ""}
        source={
          work?.video?.status === "READY"
            ? playbackFor(work.video, enrollment.expiresAt)
            : null
        }
        locked={passed}
        required={grand.requireVideo}
        maxMinutes={Math.round((await maxVideoSeconds("grand")) / 60)}
      />

      {work?.status === "SUBMITTED" && handedIn && (
        <p className="text-sm">
          Your Grand Project is waiting for review. You can still change it
          until it&apos;s reviewed.
        </p>
      )}
      {work?.status === "NEEDS_WORK" && (
        <div className="panel space-y-2 !border-amber-300 !bg-amber-50">
          <p className="font-semibold">Your instructors asked for revisions</p>
          <p className="text-sm whitespace-pre-line">{work.feedback}</p>
        </div>
      )}
      {passed ? (
        <div className="panel space-y-2 !border-green-300 !bg-green-50">
          <p className="font-semibold">Your Grand Project was approved</p>
          {work.feedback && (
            <p className="text-sm whitespace-pre-line">{work.feedback}</p>
          )}
        </div>
      ) : (
        <ActionForm
          action={submitGrandProject.bind(null, grand.id)}
          submit={handedIn ? "Submit again" : "Submit Grand Project"}
        >
          <label className="field">
            <span>Describe your work</span>
            <textarea name="text" rows={8} defaultValue={work?.text} />
          </label>
          <label className="field">
            <span>Link to your project (optional)</span>
            <input
              name="link"
              type="url"
              placeholder="https://"
              defaultValue={work?.link}
            />
          </label>
        </ActionForm>
      )}

      <section className="space-y-3" data-my-defences>
        <h2 className="text-xl font-semibold">Your defence</h2>
        {defences.length === 0 ? (
          <p className="text-sm text-slate-600">
            {handedIn
              ? "Your defence hasn't been scheduled yet. You will see the date and meeting link here."
              : "Hand in your Grand Project first. Your defence is scheduled after that."}
          </p>
        ) : (
          defences.map((d) => (
            <div
              key={d.id}
              className="panel space-y-2"
              data-my-defence={d.status}
            >
              <p className="font-semibold">
                {when.format(d.scheduledAt)} (Nigerian time),{" "}
                {d.durationMinutes} minutes
              </p>
              <p className="text-sm">
                {defenceLabels[d.status]}
                {d.outcome &&
                  `. ${d.outcome === "PASSED" ? "You passed" : "You did not pass this time"} (${d.scorePercent}%)`}
              </p>
              {d.status === "SCHEDULED" && (
                <p className="text-sm break-all">
                  Meeting link:{" "}
                  <a
                    href={d.meetingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    {d.meetingUrl}
                  </a>
                </p>
              )}
              {d.notes && d.status === "SCHEDULED" && (
                <p className="text-sm whitespace-pre-line">{d.notes}</p>
              )}
              {d.status === "COMPLETED" &&
                d.assessments.map((a) => (
                  <div key={a.id} className="text-sm text-slate-700">
                    {a.comment && (
                      <p>
                        {a.assessor.name}: {a.comment}
                      </p>
                    )}
                  </div>
                ))}
            </div>
          ))
        )}
      </section>
    </DashboardShell>
  );
}
