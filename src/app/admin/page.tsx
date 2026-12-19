import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/modules/auth/guards";
import { formatDuration, formatPrice } from "@/modules/courses/format";
import { listAllCourses } from "@/modules/courses/queries";

export default async function Page() {
  const user = await requireRole("ADMIN");
  const courses = await listAllCourses();

  return (
    <DashboardShell title="Admin dashboard" name={user.name}>
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Courses</h2>
        <div className="flex gap-2">
          <Link href="/admin/certificates" className="btn btn-outline">
            Certificates
          </Link>
          <Link href="/admin/payments" className="btn btn-outline">
            Payments
          </Link>
          <Link href="/admin/video-usage" className="btn btn-outline">
            Video usage
          </Link>
          <Link href="/admin/settings" className="btn btn-outline">
            Settings
          </Link>
          <Link href="/admin/courses/new" className="btn btn-primary">
            New course
          </Link>
        </div>
      </div>
      {courses.length === 0 ? (
        <p className="text-slate-600">No courses yet. Create your first one.</p>
      ) : (
        <ul className="panel divide-y divide-slate-200 !py-0">
          {courses.map((c) => (
            <li
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3"
            >
              <Link
                href={`/admin/courses/${c.id}`}
                className="font-medium underline"
              >
                {c.title}
              </Link>
              <span className="text-sm text-slate-600">
                {formatDuration(c.durationWeeks)}, {formatPrice(c.priceKobo)},{" "}
                {c.status === "PUBLISHED" ? "published" : "draft"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </DashboardShell>
  );
}
