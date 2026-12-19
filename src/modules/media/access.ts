import "server-only";
import { db } from "@/lib/db";
import { isActive } from "@/modules/enrollments/access";

type Viewer = { id: string; role?: string | null } | null;

async function isStaffFor(courseId: string, viewer: Viewer) {
  if (!viewer) return false;
  if (viewer.role === "ADMIN") return true;
  if (viewer.role !== "INSTRUCTOR") return false;
  return Boolean(
    await db.courseInstructor.findUnique({
      where: { courseId_userId: { courseId, userId: viewer.id } },
    }),
  );
}

async function isEnrolled(courseId: string, viewer: Viewer) {
  if (!viewer) return false;
  const e = await db.enrollment.findUnique({
    where: { userId_courseId: { userId: viewer.id, courseId } },
  });
  return Boolean(e && isActive(e));
}

/**
 * Who may see a stored file.
 *  - a cover image: anyone, once the course is published; staff before that
 *  - a lesson image or resource thumbnail: staff of that course, or a student with active access
 *    (lesson images of a free-preview lesson are public while the course is published)
 */
export async function mediaAccess(
  key: string,
  viewer: Viewer,
): Promise<"public" | "private" | null> {
  const cover = await db.course.findFirst({
    where: { coverImageKey: key },
    select: { id: true, status: true },
  });
  if (cover) {
    if (cover.status === "PUBLISHED") return "public";
    return (await isStaffFor(cover.id, viewer)) ? "private" : null;
  }

  const image = await db.lessonImage.findUnique({
    where: { storageKey: key },
    select: {
      lesson: {
        select: {
          isPreview: true,
          module: {
            select: { courseId: true, course: { select: { status: true } } },
          },
        },
      },
    },
  });
  if (image) {
    const { isPreview, module } = image.lesson;
    if (isPreview && module.course.status === "PUBLISHED") return "private";
    return (await isStaffFor(module.courseId, viewer)) ||
      (await isEnrolled(module.courseId, viewer))
      ? "private"
      : null;
  }

  const thumb = await db.resource.findFirst({
    where: { thumbnailKey: key },
    select: {
      lesson: { select: { module: { select: { courseId: true } } } },
      module: { select: { courseId: true } },
    },
  });
  if (thumb) {
    const courseId = thumb.lesson?.module.courseId ?? thumb.module?.courseId;
    if (!courseId) return null;
    return (await isStaffFor(courseId, viewer)) ||
      (await isEnrolled(courseId, viewer))
      ? "private"
      : null;
  }
  return null;
}
