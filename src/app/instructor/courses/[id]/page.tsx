import Link from "next/link";
import { notFound } from "next/navigation";
import { CurriculumEditor } from "@/components/curriculum-editor";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/modules/auth/guards";
import { getCourseForEditing } from "@/modules/courses/queries";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole("INSTRUCTOR");
  const { id } = await params;
  const course = await getCourseForEditing(id);
  if (!course || !course.instructors.some((i) => i.userId === user.id))
    notFound();

  return (
    <DashboardShell title={course.title} name={user.name}>
      <Link href="/instructor" className="text-sm underline">
        Back to your courses
      </Link>
      {course.status === "PUBLISHED" && (
        <p className="panel text-sm">
          This course is published. Module and lesson titles you change appear
          on the website straight away.
        </p>
      )}
      <Link href={`/teach/courses/${course.id}`} className="btn btn-outline">
        Assignments and final assessment
      </Link>
      <Link
        href={`/teach/courses/${course.id}/projects`}
        className="btn btn-outline"
      >
        Weekly projects
      </Link>
      <CurriculumEditor
        courseId={course.id}
        modules={course.modules}
        weeks={course.durationWeeks}
      />
    </DashboardShell>
  );
}
