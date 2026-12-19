import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/modules/auth/guards";
import { isActive } from "@/modules/enrollments/access";
import { getEnrolledCourse } from "@/modules/enrollments/queries";
import {
  dueDate,
  isPast,
  listProjectsForStudent,
} from "@/modules/projects/queries";

const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const labels = {
  NOT_STARTED: "Not started",
  SUBMITTED: "Waiting for review",
  PASSED: "Approved",
  NEEDS_WORK: "Revisions requested",
};

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requireRole("STUDENT");
  const { slug } = await params;
  const enrollment = await getEnrolledCourse(user.id, slug);
  if (!enrollment || !isActive(enrollment)) notFound();
  const projects = await listProjectsForStudent(user.id, enrollment.courseId);

  const rows = projects.map((p) => {
    const work = p.submissions[0];
    const handedIn = Boolean(work?.handedInAt);
    const state =
      !handedIn && work?.status === "SUBMITTED"
        ? "NOT_STARTED"
        : (work?.status ?? "NOT_STARTED");
    const due = dueDate(enrollment.enrolledAt, p.dueAfterDays);
    return {
      p,
      work,
      state: state as keyof typeof labels,
      due,
      late: state !== "PASSED" && isPast(due),
    };
  });
  const passed = rows.filter((r) => r.state === "PASSED");
  const scored = rows.filter((r) => r.work?.scorePercent != null);
  const average = scored.length
    ? Math.round(
        scored.reduce((n, r) => n + (r.work?.scorePercent ?? 0), 0) /
          scored.length,
      )
    : null;

  return (
    <DashboardShell title="My projects" name={user.name}>
      <Link href={`/student/courses/${slug}`} className="text-sm underline">
        Back to {enrollment.course.title}
      </Link>
      <p data-project-summary>
        {passed.length} of {rows.length} projects approved
        {average !== null && `. Average score ${average}%`}.
      </p>
      <div className="overflow-x-auto">
        <table
          className="w-full min-w-[40rem] text-left text-sm"
          data-project-tracker
        >
          <thead>
            <tr className="border-b border-slate-300">
              <th className="py-2 pr-3">Week</th>
              <th className="py-2 pr-3">Project</th>
              <th className="py-2 pr-3">Due</th>
              <th className="py-2 pr-3">Status</th>
              <th className="py-2 pr-3">Score</th>
              <th className="py-2 pr-3">Video</th>
              <th className="py-2">Tries</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ p, work, state, due, late }) => (
              <tr
                key={p.id}
                className="border-b border-slate-200"
                data-tracker-row={p.title}
              >
                <td className="py-2 pr-3">{p.weekNumber}</td>
                <td className="py-2 pr-3">
                  <Link
                    href={`/student/courses/${slug}/projects/${p.id}`}
                    className="underline"
                  >
                    {p.title}
                  </Link>
                  {!p.required && " (optional)"}
                </td>
                <td className="py-2 pr-3">
                  {date.format(due)}
                  {late && <span className="ml-1 text-red-700">Overdue</span>}
                </td>
                <td className="py-2 pr-3">{labels[state]}</td>
                <td className="py-2 pr-3">
                  {work?.scorePercent != null ? `${work.scorePercent}%` : "-"}
                </td>
                <td className="py-2 pr-3">
                  {work?.video
                    ? work.video.status === "READY"
                      ? "Uploaded"
                      : "In progress"
                    : p.requireVideo
                      ? "Needed"
                      : "-"}
                </td>
                <td className="py-2">{work?.attempts || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardShell>
  );
}
