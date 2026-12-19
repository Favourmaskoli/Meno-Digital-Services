import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { VerifyEmailButton } from "@/components/verify-email-button";
import { CourseCard } from "@/components/course-card";
import { progressForCourses } from "@/modules/lessons/queries";
import { requireRole } from "@/modules/auth/guards";
import { formatExpiry, isActive } from "@/modules/enrollments/access";
import { listEnrollmentsFor } from "@/modules/enrollments/queries";

export default async function Page() {
  const user = await requireRole("STUDENT");
  const enrollments = await listEnrollmentsFor(user.id);
  const progress = await progressForCourses(
    user.id,
    enrollments.map((e) => e.course.id),
  );

  return (
    <DashboardShell title="Student dashboard" name={user.name}>
      {!user.emailVerified && (
        <div className="panel space-y-3">
          <p>
            Your email address isn&apos;t verified yet. You&apos;ll need to
            verify it to enroll.
          </p>
          <VerifyEmailButton email={user.email} />
        </div>
      )}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">My courses</h2>
        <div className="flex gap-2">
          <Link href="/student/certificates" className="btn btn-outline">
            My certificates
          </Link>
          <Link href="/academy#courses" className="btn btn-outline">
            Browse courses
          </Link>
        </div>
      </div>
      {enrollments.length === 0 ? (
        <p className="text-slate-600">
          Courses you enroll in will appear here.
        </p>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {enrollments.map((e) => {
            const p = progress.get(e.course.id) ?? { done: 0, total: 0 };
            return (
              <li key={e.id}>
                <CourseCard
                  course={e.course}
                  href={
                    isActive(e)
                      ? `/student/courses/${e.course.slug}`
                      : `/academy/courses/${e.course.slug}`
                  }
                  footer={
                    <div className="space-y-2">
                      <p className="text-sm text-slate-600">
                        {formatExpiry(e.expiresAt)}
                      </p>
                      <progress
                        className="h-2 w-full accent-[#1b4fe0]"
                        value={p.done}
                        max={p.total || 1}
                        aria-label={`${e.course.title} progress`}
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm">
                          {p.done} of {p.total} lessons
                        </span>
                        <Link
                          href={
                            isActive(e)
                              ? `/student/courses/${e.course.slug}`
                              : `/academy/courses/${e.course.slug}`
                          }
                          className={
                            isActive(e) ? "btn btn-primary" : "btn btn-outline"
                          }
                        >
                          {isActive(e) ? "Open course" : "Renew"}
                        </Link>
                      </div>
                    </div>
                  }
                />
              </li>
            );
          })}
        </ul>
      )}
    </DashboardShell>
  );
}
