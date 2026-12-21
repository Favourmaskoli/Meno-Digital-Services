import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { EmptyState, StatusBadge } from "@/components/ui";
import { requireRole } from "@/modules/auth/guards";
import { formatDuration, formatPrice } from "@/modules/courses/format";
import { listAllCourses } from "@/modules/courses/queries";

export default async function Page() {
  const user = await requireRole("ADMIN");
  const courses = await listAllCourses();

  return (
    <DashboardShell title="Admin dashboard" name={user.name}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="section-title">Courses</h2>
        <Link href="/admin/courses/new" className="btn btn-primary">
          New course
        </Link>
      </div>
      {courses.length === 0 ? (
        <EmptyState
          title="No courses yet"
          action={{
            href: "/admin/courses/new",
            label: "Create your first course",
          }}
        >
          Create a course, add its modules and lessons, then publish it.
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Course</th>
                <th>Length</th>
                <th>Price</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link
                      href={`/admin/courses/${c.id}`}
                      className="font-medium text-brand underline"
                    >
                      {c.title}
                    </Link>
                  </td>
                  <td>{formatDuration(c.durationWeeks)}</td>
                  <td>{formatPrice(c.priceKobo)}</td>
                  <td>
                    <StatusBadge status={c.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardShell>
  );
}
