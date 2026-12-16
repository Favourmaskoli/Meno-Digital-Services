import Link from "next/link";
import { CourseFields } from "@/components/course-fields";
import { DashboardShell } from "@/components/dashboard-shell";
import { ActionForm } from "@/components/forms";
import { requireRole } from "@/modules/auth/guards";
import { createCourse } from "@/modules/courses/actions";

export default async function Page() {
  const user = await requireRole("ADMIN");

  return (
    <DashboardShell title="New course" name={user.name}>
      <Link href="/admin" className="text-sm underline">
        Back to courses
      </Link>
      <ActionForm
        action={createCourse}
        submit="Create course"
        className="panel space-y-3"
      >
        <CourseFields />
      </ActionForm>
    </DashboardShell>
  );
}
