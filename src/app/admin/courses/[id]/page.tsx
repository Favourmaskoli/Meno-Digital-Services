import Link from "next/link";
import { grantAttempt } from "@/modules/assessments/actions";
import { progressByStudent } from "@/modules/lessons/queries";
import { extendAccess } from "@/modules/enrollments/actions";
import { formatExpiry } from "@/modules/enrollments/access";
import { listEnrollmentsIn } from "@/modules/enrollments/queries";
import { notFound } from "next/navigation";
import { CourseCover } from "@/components/course-card";
import { removeCoverImage, setCoverImage } from "@/modules/media/actions";
import { isStorageConfigured } from "@/modules/storage/client";
import { CourseFields } from "@/components/course-fields";
import { CurriculumEditor } from "@/components/curriculum-editor";
import { DashboardShell } from "@/components/dashboard-shell";
import { ActionButton, ActionForm } from "@/components/forms";
import { requireRole } from "@/modules/auth/guards";
import {
  assignInstructor,
  removeInstructor,
  setPublished,
  updateCourse,
} from "@/modules/courses/actions";
import {
  getCourseForEditing,
  listInstructorUsers,
} from "@/modules/courses/queries";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole("ADMIN");
  const { id } = await params;
  const [course, instructors, enrollments, progress] = await Promise.all([
    getCourseForEditing(id),
    listInstructorUsers(),
    listEnrollmentsIn(id),
    progressByStudent(id),
  ]);
  if (!course) notFound();

  const published = course.status === "PUBLISHED";
  const assigned = new Set(course.instructors.map((i) => i.userId));
  const available = instructors.filter((i) => !assigned.has(i.id));

  return (
    <DashboardShell title={course.title} name={user.name}>
      <Link href="/admin" className="text-sm underline">
        Back to courses
      </Link>

      <section className="panel flex flex-wrap items-center justify-between gap-3">
        <p>
          {published
            ? "Published. Visitors can see this course."
            : "Draft. Only you and its instructors can see this course."}
          {published && (
            <Link
              href={`/academy/courses/${course.slug}`}
              className="ml-2 underline"
            >
              View page
            </Link>
          )}
        </p>
        <ActionButton
          action={setPublished.bind(null, course.id, !published)}
          className="btn btn-primary"
        >
          {published ? "Unpublish" : "Publish"}
        </ActionButton>
      </section>

      <Link href={`/teach/courses/${course.id}`} className="btn btn-outline">
        Assignments and final assessment
      </Link>
      <Link
        href={`/teach/courses/${course.id}/projects`}
        className="btn btn-outline ml-2"
      >
        Weekly projects
      </Link>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Course details</h2>
        <ActionForm
          action={updateCourse.bind(null, course.id)}
          submit="Save changes"
          className="panel space-y-3"
        >
          <CourseFields course={course} />
        </ActionForm>
      </section>

      <section className="space-y-4" data-cover-section>
        <h2 className="text-xl font-semibold">Cover image</h2>
        <div className="panel space-y-3">
          <CourseCover
            coverImageKey={course.coverImageKey}
            className="max-w-sm rounded-lg"
          />
          {isStorageConfigured() ? (
            <>
              <ActionForm
                action={setCoverImage.bind(null, course.id)}
                submit="Upload cover"
                className="space-y-3"
              >
                <label className="field">
                  <span>
                    Cover image (JPG, PNG or WebP, up to 5 MB, 16:9 works best)
                  </span>
                  <input
                    name="cover"
                    type="file"
                    required
                    accept="image/jpeg,image/png,image/gif,image/webp"
                  />
                </label>
              </ActionForm>
              {course.coverImageKey && (
                <ActionButton
                  action={removeCoverImage.bind(null, course.id)}
                  confirm="Remove the cover image?"
                >
                  Remove cover
                </ActionButton>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-600">
              Uploads are off until file storage is set up (see the README).
            </p>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Instructors</h2>
        {course.instructors.map(({ user: i }) => (
          <div
            key={i.id}
            className="panel flex flex-wrap items-center justify-between gap-2"
          >
            <span>
              {i.name}{" "}
              <span className="text-sm text-slate-600">({i.email})</span>
            </span>
            <ActionButton
              action={removeInstructor.bind(null, course.id, i.id)}
              label={`Remove ${i.name}`}
            >
              Remove
            </ActionButton>
          </div>
        ))}
        {available.length > 0 ? (
          <ActionForm
            action={assignInstructor.bind(null, course.id)}
            submit="Assign instructor"
            className="panel space-y-3"
          >
            <label className="field">
              <span>Instructor</span>
              <select name="userId">
                {available.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} ({i.email})
                  </option>
                ))}
              </select>
            </label>
          </ActionForm>
        ) : (
          instructors.length === 0 && (
            <p className="text-slate-600">
              No instructor accounts yet. Ask them to sign up, then run{" "}
              <code>pnpm user:role their@email.com INSTRUCTOR</code>
            </p>
          )
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Enrolled students</h2>
        {enrollments.length === 0 && (
          <p className="text-slate-600">No students yet.</p>
        )}
        {enrollments.map((e) => (
          <div
            key={e.id}
            className="panel space-y-3"
            data-enrollment={e.user.email}
          >
            <div>
              <p className="font-medium">
                {e.user.name}{" "}
                <span className="text-sm text-slate-600">({e.user.email})</span>
              </p>
              <p className="text-sm text-slate-600">
                {formatExpiry(e.expiresAt)}
              </p>
              <p className="text-sm text-slate-600">
                {progress.byUser.get(e.userId) ?? 0} of {progress.total} lessons
                completed
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-slate-600">
                Final assessment attempts allowed:{" "}
                {course.maxAttempts + e.extraAttempts}
              </span>
              <ActionButton
                className="btn btn-outline btn-small"
                action={grantAttempt.bind(null, e.id)}
              >
                Give one more attempt
              </ActionButton>
            </div>
            {e.expiresAt && (
              <ActionForm
                action={extendAccess.bind(null, e.id)}
                submit="Extend access"
              >
                <label className="field max-w-40">
                  <span>Days to add</span>
                  <input
                    name="days"
                    type="number"
                    min={1}
                    step={1}
                    required
                    placeholder="30"
                  />
                </label>
              </ActionForm>
            )}
          </div>
        ))}
      </section>

      <CurriculumEditor
        courseId={course.id}
        modules={course.modules}
        weeks={course.durationWeeks}
        isAdmin
      />
    </DashboardShell>
  );
}
