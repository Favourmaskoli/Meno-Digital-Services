-- Additive: video presentations for weekly projects, a marking rubric and mentor scores.
-- Existing projects and submissions keep their status, feedback and dates.

ALTER TABLE "project" ADD COLUMN "requireVideo" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "project_submission" ADD COLUMN "handedInAt" TIMESTAMP(3);
ALTER TABLE "project_submission" ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "project_submission" ADD COLUMN "scorePercent" INTEGER;
ALTER TABLE "project_submission" ADD COLUMN "videoId" TEXT;

-- Work already handed in (it has text or a link) counts as handed in once.
UPDATE "project_submission"
   SET "handedInAt" = "submittedAt", "attempts" = 1
 WHERE "text" <> '' OR "link" <> '';

CREATE UNIQUE INDEX "project_submission_videoId_key" ON "project_submission"("videoId");
ALTER TABLE "project_submission"
  ADD CONSTRAINT "project_submission_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "video"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "rubric_criterion" (
  "id" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "maxPoints" INTEGER NOT NULL,
  "position" INTEGER NOT NULL,
  CONSTRAINT "rubric_criterion_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "rubric_criterion_courseId_position_idx" ON "rubric_criterion"("courseId", "position");
ALTER TABLE "rubric_criterion"
  ADD CONSTRAINT "rubric_criterion_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "project_score" (
  "id" TEXT NOT NULL,
  "submissionId" TEXT NOT NULL,
  "criterion" TEXT NOT NULL,
  "maxPoints" INTEGER NOT NULL,
  "points" INTEGER NOT NULL,
  "comment" TEXT NOT NULL DEFAULT '',
  "position" INTEGER NOT NULL,
  CONSTRAINT "project_score_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "project_score_submissionId_idx" ON "project_score"("submissionId");
ALTER TABLE "project_score"
  ADD CONSTRAINT "project_score_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "project_submission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
