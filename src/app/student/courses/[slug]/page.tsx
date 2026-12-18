import Link from "next/link";
import { getRequirements } from "@/modules/assessments/queries";
import { listAssignmentsForStudent } from "@/modules/assignments/queries";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/modules/auth/guards";
import { formatExpiry, isActive } from "@/modules/enrollments/access";
import { getEnrolledCourse } from "@/modules/enrollments/queries";
import { completedLessonIds } from "@/modules/lessons/queries";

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

  const done = await completedLessonIds(user.id, course.id);
  const total = course.modules.reduce((n, m) => n + m.lessons.length, 0);

  const [assignments, needs] = await Promise.all([
    listAssignmentsForStudent(user.id, course.id),
    getRequirements(user.id, enrollment),
  ]);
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
            Final assessment: {needs.finalPassed ? "passed" : "not passed yet"}
          </li>
        </ul>
        {needs.complete && (
          <p className="text-sm font-semibold text-green-800">
            You&apos;ve met every requirement. Certificate downloads are coming
            soon.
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
