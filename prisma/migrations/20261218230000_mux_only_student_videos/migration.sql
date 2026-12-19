-- Additive: lets a video belong to a student instead of a lesson, adds a failure reason,
-- and records Mux webhook deliveries. Nothing is dropped or rewritten.

ALTER TABLE "video" ALTER COLUMN "lessonId" DROP NOT NULL;
ALTER TABLE "video" ADD COLUMN "ownerId" TEXT;
ALTER TABLE "video" ADD COLUMN "errorMessage" TEXT NOT NULL DEFAULT '';

ALTER TABLE "video"
  ADD CONSTRAINT "video_owner_fkey" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A video is either course content (lesson) or a student's own (owner), never neither.
ALTER TABLE "video"
  ADD CONSTRAINT "video_lesson_or_owner" CHECK (("lessonId" IS NOT NULL) <> ("ownerId" IS NOT NULL));

CREATE INDEX "video_ownerId_idx" ON "video"("ownerId");

CREATE TABLE "mux_webhook_event" (
  "id" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "mux_webhook_event_pkey" PRIMARY KEY ("id")
);
