import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { VideoPlayer } from "@/components/video-player";
import { playbackFor } from "@/modules/videos/queries";
import { findPreviewLesson } from "@/modules/lessons/queries";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string; lessonId: string }>;
}) {
  await connection();
  const { slug, lessonId } = await params;
  const lesson = await findPreviewLesson(slug, lessonId);
  if (!lesson) notFound();
  const playable = lesson.videos.flatMap((v) => {
    const source = playbackFor(v);
    return source ? [{ ...v, source }] : [];
  });
  if (playable.length === 0) notFound();

  return (
    <div className="wrap max-w-4xl space-y-6 py-10 md:py-16">
      <Link href={`/academy/courses/${slug}`} className="text-sm underline">
        Back to the course
      </Link>
      <div>
        <p className="text-sm text-brand">Free preview</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-navy">
          {lesson.title}
        </h1>
      </div>
      {playable.map((v) => (
        <section key={v.id} className="space-y-2">
          {playable.length > 1 && <h2 className="font-semibold">{v.title}</h2>}
          <VideoPlayer source={v.source} title={v.title} />
          {v.description && (
            <p className="text-sm whitespace-pre-line">{v.description}</p>
          )}
        </section>
      ))}
    </div>
  );
}
