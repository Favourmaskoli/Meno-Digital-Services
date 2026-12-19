-- A lesson can now hold several videos, each with its own provider.
CREATE TYPE "VideoProvider" AS ENUM ('MUX', 'NEON');

CREATE TABLE "video" (
    "id" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "provider" "VideoProvider" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "status" "VideoStatus" NOT NULL DEFAULT 'NONE',
    "durationSeconds" INTEGER,
    "providerData" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "video_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "video_progress" (
    "userId" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "video_progress_pkey" PRIMARY KEY ("userId","videoId")
);

CREATE INDEX "video_lessonId_position_idx" ON "video"("lessonId", "position");
CREATE INDEX "video_progress_videoId_idx" ON "video_progress"("videoId");

ALTER TABLE "video" ADD CONSTRAINT "video_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "video_progress" ADD CONSTRAINT "video_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "video_progress" ADD CONSTRAINT "video_progress_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "video"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Copy every existing single-video lesson into the new table. Nothing is deleted:
-- the old lesson columns stay as they are. "required" is false so lessons that students
-- could already complete keep working exactly as before; admins can switch it on.
INSERT INTO "video" ("id", "lessonId", "provider", "title", "position", "required", "status", "providerData")
SELECT 'vid_' || l."id", l."id", 'MUX', l."title", 1, false, l."videoStatus",
       jsonb_strip_nulls(jsonb_build_object(
         'uploadId', l."muxUploadId",
         'assetId', l."muxAssetId",
         'playbackId', l."muxPlaybackId"))
FROM "lesson" l
WHERE l."videoStatus" <> 'NONE'
ON CONFLICT ("id") DO NOTHING;
