import Link from "next/link";
import { notFound } from "next/navigation";
import { CompleteButton } from "@/components/complete-button";
import { DashboardShell } from "@/components/dashboard-shell";
import { LessonBody, ResourceList } from "@/components/lesson-content";
import { LessonVideos } from "@/components/lesson-videos";
import { requireRole } from "@/modules/auth/guards";
import { isActive } from "@/modules/enrollments/access";
import { getEnrolledCourse } from "@/modules/enrollments/queries";
import { completedLessonIds } from "@/modules/lessons/queries";
import { playbackFor, watchedVideoIds } from "@/modules/videos/queries";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string; lessonId: string }>;
}) {
  const user = await requireRole("STUDENT");
  const { slug, lessonId } = await params;
  const enrollment = await getEnrolledCourse(user.id, slug);
  if (!enrollment || !isActive(enrollment)) notFound();

  const lessons = enrollment.course.modules.flatMap((m) => m.lessons);
  const index = lessons.findIndex((l) => l.id === lessonId);
  if (index < 0) notFound();
  const lesson = lessons[index];
  const [done, watched] = await Promise.all([
    completedLessonIds(user.id, enrollment.course.id),
    watchedVideoIds(user.id, [lesson.id]),
  ]);
  const base = `/student/courses/${slug}`;

  return (
    <DashboardShell title={lesson.title} name={user.name}>
      <Link href={base} className="text-sm underline">
        Back to {enrollment.course.title}
      </Link>
      <LessonVideos
        key={lesson.id}
        videos={lesson.videos
          .filter((v) => v.status === "READY")
          .map((v) => ({
            id: v.id,
            title: v.title,
            description: v.description,
            required: v.required,
            watched: watched.has(v.id),
            source: playbackFor(v, enrollment.expiresAt),
          }))}
      />
      <LessonBody description={lesson.description} images={lesson.images} />
      <ResourceList resources={lesson.resources} />
      <div>
        <CompleteButton lessonId={lesson.id} done={done.has(lesson.id)} />
      </div>
      <nav aria-label="Lessons" className="flex justify-between gap-3">
        {index > 0 ? (
          <Link
            href={`${base}/lessons/${lessons[index - 1].id}`}
            className="btn btn-outline"
          >
            Previous lesson
          </Link>
        ) : (
          <span />
        )}
        {index < lessons.length - 1 && (
          <Link
            href={`${base}/lessons/${lessons[index + 1].id}`}
            className="btn btn-outline"
          >
            Next lesson
          </Link>
        )}
      </nav>
    </DashboardShell>
  );
}
