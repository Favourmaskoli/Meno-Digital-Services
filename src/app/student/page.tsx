import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { VerifyEmailButton } from "@/components/verify-email-button";
import { requireRole } from "@/modules/auth/guards";
import { formatExpiry, isActive } from "@/modules/enrollments/access";
import { listEnrollmentsFor } from "@/modules/enrollments/queries";

export default async function Page() {
  const user = await requireRole("STUDENT");
  const enrollments = await listEnrollmentsFor(user.id);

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
        <Link href="/academy#courses" className="btn btn-outline">
          Browse courses
        </Link>
      </div>
      {enrollments.length === 0 ? (
        <p className="text-slate-600">
          Courses you enroll in will appear here.
        </p>
      ) : (
        <ul className="space-y-3">
          {enrollments.map((e) => (
            <li
              key={e.id}
              className="panel flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <p className="font-semibold">{e.course.title}</p>
                <p className="text-sm text-slate-600">
                  {formatExpiry(e.expiresAt)}
                </p>
              </div>
              {isActive(e) ? (
                <Link
                  href={`/student/courses/${e.course.slug}`}
                  className="btn btn-primary"
                >
                  Open course
                </Link>
              ) : (
                <Link
                  href={`/academy/courses/${e.course.slug}`}
                  className="btn btn-outline"
                >
                  Renew
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </DashboardShell>
  );
}
