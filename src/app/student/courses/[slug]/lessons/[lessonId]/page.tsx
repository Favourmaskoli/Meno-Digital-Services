import Link from "next/link";
import { notFound } from "next/navigation";
import { CompleteButton } from "@/components/complete-button";
import { DashboardShell } from "@/components/dashboard-shell";
import { VideoPlayer } from "@/components/video-player";
import { requireRole } from "@/modules/auth/guards";
import { isActive } from "@/modules/enrollments/access";
import { getEnrolledCourse } from "@/modules/enrollments/queries";
import { isMuxConfigured, signPlayback } from "@/modules/lessons/mux";
import { completedLessonIds } from "@/modules/lessons/queries";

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
  const done = await completedLessonIds(user.id, enrollment.course.id);
  const base = `/student/courses/${slug}`;

  return (
    <DashboardShell title={lesson.title} name={user.name}>
      <Link href={base} className="text-sm underline">
        Back to {enrollment.course.title}
      </Link>
      {lesson.videoStatus === "READY" &&
      lesson.muxPlaybackId &&
      isMuxConfigured() ? (
        <VideoPlayer
          key={lesson.id}
          playbackId={lesson.muxPlaybackId}
          tokens={signPlayback(lesson.muxPlaybackId, enrollment.expiresAt)}
          title={lesson.title}
        />
      ) : (
        <p className="panel text-slate-600">
          There&apos;s no video for this lesson yet.
        </p>
      )}
      {lesson.description && (
        <p className="whitespace-pre-line">{lesson.description}</p>
      )}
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
