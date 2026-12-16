import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/modules/auth/guards";
import { listCoursesTaughtBy } from "@/modules/courses/queries";

export default async function Page() {
  const user = await requireRole("INSTRUCTOR");
  const courses = await listCoursesTaughtBy(user.id);

  return (
    <DashboardShell title="Instructor dashboard" name={user.name}>
      <h2 className="text-xl font-semibold">Your courses</h2>
      {courses.length === 0 ? (
        <p className="text-slate-600">
          You haven&apos;t been assigned a course yet. An admin can assign one
          to you.
        </p>
      ) : (
        <ul className="panel divide-y divide-slate-200 !py-0">
          {courses.map((c) => (
            <li
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3"
            >
              <Link
                href={`/instructor/courses/${c.id}`}
                className="font-medium underline"
              >
                {c.title}
              </Link>
              <span className="text-sm text-slate-600">
                {c.status === "PUBLISHED" ? "published" : "draft"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </DashboardShell>
  );
}
