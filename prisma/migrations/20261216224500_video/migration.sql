CREATE TYPE "VideoStatus" AS ENUM ('NONE', 'UPLOADING', 'PROCESSING', 'READY', 'ERRORED');

ALTER TABLE "lesson"
    ADD COLUMN "isPreview" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "videoStatus" "VideoStatus" NOT NULL DEFAULT 'NONE',
    ADD COLUMN "muxUploadId" TEXT,
    ADD COLUMN "muxAssetId" TEXT,
    ADD COLUMN "muxPlaybackId" TEXT;

CREATE TABLE "lesson_progress" (
    "userId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lesson_progress_pkey" PRIMARY KEY ("userId","lessonId")
);

CREATE INDEX "lesson_progress_lessonId_idx" ON "lesson_progress"("lessonId");

ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
