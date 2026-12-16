import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/modules/auth/guards";
import { formatExpiry, isActive } from "@/modules/enrollments/access";
import { getEnrolledCourse } from "@/modules/enrollments/queries";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requireRole("STUDENT");
  const enrollment = await getEnrolledCourse(user.id, (await params).slug);
  if (!enrollment || !isActive(enrollment)) notFound();
  const { course } = enrollment;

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
      {course.modules.map((module, i) => (
        <section key={module.id} className="panel">
          <h2 className="font-semibold">
            Module {i + 1}: {module.title}
          </h2>
          <ol className="mt-3 divide-y divide-slate-200">
            {module.lessons.map((lesson, l) => (
              <li key={lesson.id} className="py-3">
                <p className="font-medium">
                  {l + 1}. {lesson.title}
                  {!lesson.required && (
                    <span className="ml-2 text-sm text-slate-500">
                      (optional)
                    </span>
                  )}
                </p>
                {lesson.description && (
                  <p className="mt-2 text-sm whitespace-pre-line text-slate-700">
                    {lesson.description}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </DashboardShell>
  );
}
