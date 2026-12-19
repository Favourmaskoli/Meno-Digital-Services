-- Course cover image: the storage key of the uploaded image.
ALTER TABLE "course" ADD COLUMN "coverImageKey" TEXT;

CREATE TYPE "ImagePlacement" AS ENUM ('TOP', 'BOTTOM', 'LEFT', 'RIGHT');
CREATE TYPE "ResourceType" AS ENUM ('YOUTUBE', 'VIDEO_LINK', 'ARTICLE', 'DOCUMENTATION', 'PLATFORM', 'OTHER');

CREATE TABLE "lesson_image" (
    "id" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "altText" TEXT NOT NULL,
    "caption" TEXT NOT NULL DEFAULT '',
    "placement" "ImagePlacement" NOT NULL DEFAULT 'TOP',
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "lesson_image_pkey" PRIMARY KEY ("id")
);

-- A resource belongs to exactly one lesson or exactly one module (section).
CREATE TABLE "resource" (
    "id" TEXT NOT NULL,
    "lessonId" TEXT,
    "moduleId" TEXT,
    "type" "ResourceType" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "url" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "thumbnailKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "resource_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "resource_one_parent" CHECK (("lessonId" IS NULL) <> ("moduleId" IS NULL))
);

CREATE UNIQUE INDEX "lesson_image_storageKey_key" ON "lesson_image"("storageKey");
CREATE INDEX "lesson_image_lessonId_position_idx" ON "lesson_image"("lessonId", "position");
CREATE INDEX "resource_lessonId_position_idx" ON "resource"("lessonId", "position");
CREATE INDEX "resource_moduleId_position_idx" ON "resource"("moduleId", "position");

ALTER TABLE "lesson_image" ADD CONSTRAINT "lesson_image_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "resource" ADD CONSTRAINT "resource_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "resource" ADD CONSTRAINT "resource_moduleId_fkey" FOREIGN KEY ("moduleId") REFERENCES "module"("id") ON DELETE CASCADE ON UPDATE CASCADE;
