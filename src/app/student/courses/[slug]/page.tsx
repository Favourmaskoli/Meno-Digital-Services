import Link from "next/link";
import { getRequirements } from "@/modules/assessments/queries";
import { listAssignmentsForStudent } from "@/modules/assignments/queries";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/modules/auth/guards";
import { formatExpiry, isActive } from "@/modules/enrollments/access";
import { getEnrolledCourse } from "@/modules/enrollments/queries";
import { formatDuration } from "@/modules/courses/format";
import { claimCertificate } from "@/modules/certificates/actions";
import { findCertificate } from "@/modules/certificates/queries";
import { ResourceList } from "@/components/lesson-content";
import { ActionButton } from "@/components/forms";
import { dueDate, listProjectsForStudent } from "@/modules/projects/queries";
import { completedLessonIds } from "@/modules/lessons/queries";
import { nextClass, liveZone } from "@/modules/live-classes/queries";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requireRole("STUDENT");
  const { slug } = await params;
  const enrollment = await getEnrolledCourse(user.id, slug);
  if (!enrollment || !isActive(enrollment)) notFound();
  const { course } = enrollment;
  const nextLive = await nextClass(course.id);
  const liveWhen = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: liveZone,
  });

  const done = await completedLessonIds(user.id, course.id);
  const total = course.modules.reduce((n, m) => n + m.lessons.length, 0);

  const [assignments, needs, projects, certificate] = await Promise.all([
    listAssignmentsForStudent(user.id, course.id),
    getRequirements(user.id, enrollment),
    listProjectsForStudent(user.id, course.id),
    findCertificate(user.id, course.id),
  ]);
  const dayFormat = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const weeks = Array.from({ length: course.durationWeeks }, (_, i) => i + 1);
  const projectStatus = (p: (typeof projects)[number]) => {
    const w = p.submissions[0];
    return w && (w.handedInAt || w.status !== "SUBMITTED")
      ? workLabels[w.status]
      : "Not started";
  };
  const remaining = projects.filter(
    (p) => p.submissions[0]?.status !== "PASSED",
  );
  const workLabels = {
    SUBMITTED: "Waiting for review",
    PASSED: "Passed",
    NEEDS_WORK: "Needs more work",
  };

  return (
    <DashboardShell title={course.title} name={user.name}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/student" className="text-sm underline">
          Back to my courses
        </Link>
        <span className="text-sm text-slate-600">
          {formatExpiry(enrollment.expiresAt)}
        </span>
      </div>
      <p className="text-sm text-slate-600">
        Planned length: {formatDuration(course.durationWeeks)}. Your access
        period is separate and shown above.
      </p>
      <div className="space-y-2">
        <p className="text-sm font-medium">
          {done.size} of {total} lessons completed
        </p>
        <progress
          className="h-2 w-full accent-[#1b4fe0]"
          value={done.size}
          max={total || 1}
          aria-label="Course progress"
        />
      </div>
      <section className="space-y-3" data-schedule>
        <h2 className="text-xl font-semibold">Weekly schedule</h2>
        {weeks.map((week) => {
          const mods = course.modules.filter((m) => m.weekNumber === week);
          const wp = projects.filter((p) => p.weekNumber === week);
          return (
            <div
              key={week}
              className="panel space-y-2"
              data-schedule-week={week}
            >
              <h3 className="font-semibold">Week {week}</h3>
              {mods.map((m) => (
                <p key={m.id} className="text-sm">
                  Lessons: {m.title} (
                  {m.lessons.filter((l) => done.has(l.id)).length} of{" "}
                  {m.lessons.length} done)
                </p>
              ))}
              {wp.map((p) => (
                <Link
                  key={p.id}
                  href={`/student/courses/${slug}/projects/${p.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 text-sm hover:text-brand"
                >
                  <span className="font-medium">
                    Project: {p.title}
                    {!p.required && (
                      <span className="ml-2 font-normal text-slate-500">
                        (optional)
                      </span>
                    )}
                  </span>
                  <span className="text-slate-600">
                    {projectStatus(p)}, due{" "}
                    {dayFormat.format(
                      dueDate(enrollment.enrolledAt, p.dueAfterDays),
                    )}
                  </span>
                </Link>
              ))}
              {mods.length === 0 && wp.length === 0 && (
                <p className="text-sm text-slate-600">Nothing scheduled yet.</p>
              )}
            </div>
          );
        })}
        <p className="text-sm">
          <Link
            href={`/student/courses/${slug}/projects`}
            className="underline"
            data-project-tracker-link
          >
            Track all my projects
          </Link>
        </p>
        <p className="text-sm">
          <Link
            href={`/student/courses/${slug}/live-classes`}
            className="underline"
            data-live-link
          >
            Live classes and recordings
          </Link>
          {nextLive && (
            <span className="text-slate-600" data-next-class>
              {" "}
              (next: {nextLive.title}, {liveWhen.format(nextLive.startsAt)} WAT)
            </span>
          )}
        </p>
        {course.grandProject && (
          <p className="text-sm">
            <Link
              href={`/student/courses/${slug}/grand-project`}
              className="underline"
              data-grand-link
            >
              Grand Project and defence
            </Link>
          </p>
        )}
        <p className="text-sm" data-projects-remaining>
          {projects.length === 0
            ? "This course has no weekly projects yet."
            : remaining.length === 0
              ? "All weekly projects are approved."
              : `Projects still to finish: ${remaining.map((p) => `week ${p.weekNumber}`).join(", ")}.`}
        </p>
      </section>
      {course.modules.map((module, i) => (
        <section key={module.id} className="panel">
          <h2 className="font-semibold">
            Module {i + 1}: {module.title}
          </h2>
          <ol className="mt-3 divide-y divide-slate-200">
            {module.lessons.map((lesson, l) => (
              <li key={lesson.id}>
                <Link
                  href={`/student/courses/${slug}/lessons/${lesson.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 hover:text-brand"
                >
                  <span className="font-medium">
                    {l + 1}. {lesson.title}
                    {!lesson.required && (
                      <span className="ml-2 text-sm font-normal text-slate-500">
                        (optional)
                      </span>
                    )}
                  </span>
                  {done.has(lesson.id) && (
                    <span className="text-sm text-green-800">Completed</span>
                  )}
                </Link>
              </li>
            ))}
          </ol>
          <div className="mt-3">
            <ResourceList
              resources={module.resources}
              heading="Further learning for this module"
            />
          </div>
        </section>
      ))}
      <section className="panel">
        <h2 className="font-semibold">Assignments</h2>
        {assignments.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">
            This course has no assignments yet.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-200">
            {assignments.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/student/courses/${slug}/assignments/${a.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 hover:text-brand"
                >
                  <span className="font-medium">
                    {a.title}
                    {!a.required && (
                      <span className="ml-2 text-sm font-normal text-slate-500">
                        (optional)
                      </span>
                    )}
                  </span>
                  <span className="text-sm text-slate-600">
                    {a.submissions[0]
                      ? workLabels[a.submissions[0].status]
                      : "Not submitted"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="panel space-y-4">
        <h2 className="font-semibold">Your certificate</h2>
        <ul className="space-y-1 text-sm">
          <li>
            Required lessons completed: {needs.lessonsDone} of {needs.lessons}
          </li>
          <li>
            Required assignments passed: {needs.assignmentsPassed} of{" "}
            {needs.assignments}
          </li>
          <li>
            Weekly projects approved: {needs.projectsPassed} of {needs.projects}
            {!needs.requireProjects && " (not required for this course)"}
          </li>
          {needs.grandProjectApplies && (
            <li data-req-grand>
              Grand Project:{" "}
              {needs.grandProjectPassed ? "approved" : "not approved yet"}
            </li>
          )}
          {needs.defenceApplies && (
            <li data-req-defence>
              Grand Project defence:{" "}
              {needs.defencePassed ? "passed" : "not passed yet"}
            </li>
          )}
          <li>
            Final assessment: {needs.finalPassed ? "passed" : "not passed yet"}
          </li>
        </ul>
        {certificate ? (
          <Link
            href={`/certificates/${certificate.number}`}
            className="btn btn-sun"
          >
            View your certificate
          </Link>
        ) : needs.complete ? (
          <div className="space-y-2">
            <p className="text-sm font-semibold text-green-800">
              You&apos;ve met every requirement.
            </p>
            <ActionButton
              className="btn btn-sun"
              action={claimCertificate.bind(null, course.id)}
            >
              Get my certificate
            </ActionButton>
          </div>
        ) : (
          <p className="text-sm text-slate-600">
            Your certificate unlocks when every requirement above is met.
          </p>
        )}
        <Link
          href={`/student/courses/${slug}/assessment`}
          className="btn btn-primary"
        >
          {needs.finalPassed
            ? "View final assessment"
            : "Go to final assessment"}
        </Link>
      </section>
    </DashboardShell>
  );
}
