import Link from "next/link";
import {
  formatAccess,
  formatDuration,
  formatPrice,
  levelLabels,
} from "@/modules/courses/format";
import { mediaUrl } from "@/modules/storage/images";

/** The cover image, or a plain designed panel when the course has none. */
export function CourseCover({
  coverImageKey,
  className = "",
}: {
  coverImageKey: string | null;
  className?: string;
}) {
  return (
    <div
      className={`aspect-[16/9] w-full overflow-hidden bg-navy ${className}`}
      data-cover={coverImageKey ? "image" : "fallback"}
    >
      {coverImageKey ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={mediaUrl(coverImageKey)}
          alt=""
          className="h-full w-full object-cover"
          loading="lazy"
        />
      ) : (
        <div
          aria-hidden="true"
          className="flex h-full items-end bg-gradient-to-br from-navy to-brand p-4"
        >
          <span className="text-sm font-bold text-white/90">
            Meno Digital Academy
          </span>
        </div>
      )}
    </div>
  );
}

type CardCourse = {
  title: string;
  slug: string;
  summary: string;
  level?: keyof typeof levelLabels;
  coverImageKey: string | null;
  durationWeeks: number;
  priceKobo?: number;
  accessDays?: number | null;
  instructors: { user: { name: string } }[];
};

export function CourseCard({
  course,
  href,
  footer,
}: {
  course: CardCourse;
  href: string;
  footer?: React.ReactNode;
}) {
  return (
    <div
      className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white shadow-sm transition-shadow hover:shadow-md"
      data-course-card={course.slug}
    >
      <Link href={href} className="flex flex-1 flex-col">
        <CourseCover coverImageKey={course.coverImageKey} />
        <div className="flex flex-1 flex-col p-5">
          {course.level && (
            <span className="badge badge-blue self-start">
              {levelLabels[course.level]}
            </span>
          )}
          <h3 className="mt-2 text-lg leading-snug font-bold text-navy">
            {course.title}
          </h3>
          <p className="muted mt-1.5 line-clamp-3 text-sm">{course.summary}</p>
          {course.instructors.length > 0 && (
            <p className="muted mt-3 text-sm">
              With {course.instructors.map((i) => i.user.name).join(", ")}
            </p>
          )}
          <div className="mt-auto flex flex-wrap items-baseline justify-between gap-2 pt-5">
            {course.priceKobo !== undefined && (
              <span className="text-xl font-extrabold text-navy">
                {formatPrice(course.priceKobo)}
              </span>
            )}
            <span className="text-sm text-slate-600">
              {formatDuration(course.durationWeeks)}
              {course.accessDays !== undefined &&
                ` · ${formatAccess(course.accessDays)}`}
            </span>
          </div>
        </div>
      </Link>
      {footer && <div className="border-t border-slate-200 p-4">{footer}</div>}
    </div>
  );
}
