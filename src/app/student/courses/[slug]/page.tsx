import Link from "next/link";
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
    </DashboardShell>
  );
}
