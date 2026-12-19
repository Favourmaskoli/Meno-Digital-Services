import Link from "next/link";
import { CourseCover } from "@/components/course-card";
import { EnrollBox } from "@/components/enroll-box";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import {
  formatAccess,
  formatDuration,
  formatPrice,
  levelLabels,
} from "@/modules/courses/format";
import { getPublishedCourse } from "@/modules/courses/queries";

export default async function CoursePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const course = await getPublishedCourse((await params).slug);
  if (!course) notFound();

  return (
    <div className="wrap grid items-start gap-10 py-10 md:grid-cols-[1fr_20rem] md:py-16">
      <div className="min-w-0">
        <Link href="/academy#courses" className="text-sm underline">
          All courses
        </Link>
        {course.coverImageKey && (
          <CourseCover
            coverImageKey={course.coverImageKey}
            className="mt-4 rounded-2xl"
          />
        )}
        <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-balance text-navy">
          {course.title}
        </h1>
        <p className="mt-4 text-lg text-slate-600">{course.summary}</p>
        {course.description && (
          <p className="mt-8 max-w-prose whitespace-pre-line">
            {course.description}
          </p>
        )}
        <h2 className="mt-12 text-2xl font-bold">What the course covers</h2>
        <div className="mt-6 space-y-4">
          {course.modules.map((module, i) => (
            <section
              key={module.id}
              className="rounded-2xl border border-slate-200 bg-white p-5"
            >
              <h3 className="font-bold">
                Module {i + 1}: {module.title}
              </h3>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-slate-700">
                {module.lessons.map((lesson) => (
                  <li key={lesson.id}>
                    {lesson.title}
                    {lesson.isPreview && lesson.videos.length > 0 && (
                      <Link
                        href={`/academy/courses/${course.slug}/preview/${lesson.id}`}
                        className="ml-3 text-sm font-semibold text-brand underline"
                      >
                        Watch free preview
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </div>
      <aside className="order-first rounded-2xl bg-navy p-6 text-white md:sticky md:top-6 md:order-none">
        <p className="text-4xl font-extrabold">
          {formatPrice(course.priceKobo)}
        </p>
        <dl className="mt-5 space-y-3 text-sm">
          <div>
            <dt className="text-blue-200">Course length</dt>
            <dd className="font-semibold">
              {formatDuration(course.durationWeeks)}, with a project every week
            </dd>
          </div>
          <div>
            <dt className="text-blue-200">Access</dt>
            <dd className="font-semibold">{formatAccess(course.accessDays)}</dd>
          </div>
          <div>
            <dt className="text-blue-200">Level</dt>
            <dd className="font-semibold">{levelLabels[course.level]}</dd>
          </div>
          {course.instructors.length > 0 && (
            <div>
              <dt className="text-blue-200">
                {course.instructors.length > 1 ? "Instructors" : "Instructor"}
              </dt>
              <dd className="font-semibold">
                {course.instructors.map((i) => i.user.name).join(", ")}
              </dd>
            </div>
          )}
        </dl>
        <div className="mt-6">
          <EnrollBox courseId={course.id} slug={course.slug} />
        </div>
      </aside>
    </div>
  );
}
