-- Additive: a new table and a link from a video to a live class.
-- The one-owner rule on videos is widened to allow a third owner (a live class). Existing rows already satisfy it.
CREATE TYPE "LiveClassStatus" AS ENUM ('SCHEDULED', 'CANCELLED');

CREATE TABLE "live_class" (
  "id" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "startsAt" TIMESTAMP(3) NOT NULL,
  "durationMinutes" INTEGER NOT NULL DEFAULT 60,
  "meetingUrl" TEXT NOT NULL,
  "status" "LiveClassStatus" NOT NULL DEFAULT 'SCHEDULED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "live_class_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "live_class_courseId_startsAt_idx" ON "live_class"("courseId", "startsAt");
ALTER TABLE "live_class" ADD CONSTRAINT "live_class_courseId_fkey"
  FOREIGN KEY ("courseId") REFERENCES "course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "video" ADD COLUMN "liveClassId" TEXT;
CREATE UNIQUE INDEX "video_liveClassId_key" ON "video"("liveClassId");
ALTER TABLE "video" ADD CONSTRAINT "video_liveClassId_fkey"
  FOREIGN KEY ("liveClassId") REFERENCES "live_class"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "video" DROP CONSTRAINT "video_lesson_or_owner";
ALTER TABLE "video" ADD CONSTRAINT "video_one_parent" CHECK (
  (("lessonId" IS NOT NULL)::int + ("ownerId" IS NOT NULL)::int + ("liveClassId" IS NOT NULL)::int) = 1
);
