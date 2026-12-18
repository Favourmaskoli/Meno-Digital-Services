import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { ActionForm } from "@/components/forms";
import { requireRole } from "@/modules/auth/guards";
import { submitAssignment } from "@/modules/assignments/actions";
import { listAssignmentsForStudent } from "@/modules/assignments/queries";
import { isActive } from "@/modules/enrollments/access";
import { getEnrolledCourse } from "@/modules/enrollments/queries";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string; assignmentId: string }>;
}) {
  const user = await requireRole("STUDENT");
  const { slug, assignmentId } = await params;
  const enrollment = await getEnrolledCourse(user.id, slug);
  if (!enrollment || !isActive(enrollment)) notFound();

  const assignments = await listAssignmentsForStudent(
    user.id,
    enrollment.courseId,
  );
  const assignment = assignments.find((a) => a.id === assignmentId);
  if (!assignment) notFound();
  const work = assignment.submissions[0];
  const passed = work?.status === "PASSED";

  return (
    <DashboardShell title={assignment.title} name={user.name}>
      <Link href={`/student/courses/${slug}`} className="text-sm underline">
        Back to {enrollment.course.title}
      </Link>
      <p className="panel whitespace-pre-line">{assignment.instructions}</p>
      {work?.status === "SUBMITTED" && (
        <p className="text-sm">
          Your work is waiting for review. You can still change it until
          it&apos;s graded.
        </p>
      )}
      {work?.status === "NEEDS_WORK" && (
        <div className="panel space-y-2 !border-amber-300 !bg-amber-50">
          <p className="font-semibold">Your instructor asked for more work</p>
          <p className="text-sm whitespace-pre-line">{work.feedback}</p>
        </div>
      )}
      {passed ? (
        <div className="panel space-y-3 !border-green-300 !bg-green-50">
          <p className="font-semibold">You passed this assignment</p>
          {work.feedback && (
            <p className="text-sm whitespace-pre-line">{work.feedback}</p>
          )}
        </div>
      ) : (
        <ActionForm
          action={submitAssignment.bind(null, assignment.id)}
          submit={work ? "Submit again" : "Submit assignment"}
        >
          <label className="field">
            <span>Your answer</span>
            <textarea name="text" rows={8} defaultValue={work?.text} />
          </label>
          <label className="field">
            <span>Link to your work (optional, e.g. Google Drive)</span>
            <input
              name="link"
              type="url"
              placeholder="https://"
              defaultValue={work?.link}
            />
          </label>
        </ActionForm>
      )}
    </DashboardShell>
  );
}
