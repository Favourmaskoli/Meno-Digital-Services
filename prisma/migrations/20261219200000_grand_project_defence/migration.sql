-- Additive: Grand Project, defence scheduling and assessment, and two certificate switches.
-- Both switches are OFF for every existing course, so no certificate rule changes by itself.

ALTER TABLE "course" ADD COLUMN "requireGrandProject" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "course" ADD COLUMN "requireDefence" BOOLEAN NOT NULL DEFAULT false;

CREATE TYPE "DefenceStatus" AS ENUM ('SCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW');
CREATE TYPE "DefenceOutcome" AS ENUM ('PASSED', 'FAILED');

CREATE TABLE "grand_project" (
  "id" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "objectives" TEXT NOT NULL DEFAULT '',
  "instructions" TEXT NOT NULL DEFAULT '',
  "deliverables" TEXT NOT NULL DEFAULT '',
  "submissionRequirements" TEXT NOT NULL DEFAULT '',
  "requireVideo" BOOLEAN NOT NULL DEFAULT true,
  "dueAfterDays" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "grand_project_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "grand_project_courseId_key" ON "grand_project"("courseId");
ALTER TABLE "grand_project" ADD CONSTRAINT "grand_project_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "grand_project_submission" (
  "id" TEXT NOT NULL,
  "grandProjectId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "text" TEXT NOT NULL DEFAULT '',
  "link" TEXT NOT NULL DEFAULT '',
  "status" "SubmissionStatus" NOT NULL DEFAULT 'SUBMITTED',
  "feedback" TEXT NOT NULL DEFAULT '',
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "gradedAt" TIMESTAMP(3),
  "handedInAt" TIMESTAMP(3),
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "videoId" TEXT,
  CONSTRAINT "grand_project_submission_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "grand_project_submission_videoId_key" ON "grand_project_submission"("videoId");
CREATE UNIQUE INDEX "grand_project_submission_grandProjectId_userId_key" ON "grand_project_submission"("grandProjectId", "userId");
CREATE INDEX "grand_project_submission_userId_idx" ON "grand_project_submission"("userId");
ALTER TABLE "grand_project_submission" ADD CONSTRAINT "grand_project_submission_grandProjectId_fkey" FOREIGN KEY ("grandProjectId") REFERENCES "grand_project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "grand_project_submission" ADD CONSTRAINT "grand_project_submission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "grand_project_submission" ADD CONSTRAINT "grand_project_submission_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "video"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "defence" (
  "id" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "scheduledAt" TIMESTAMP(3) NOT NULL,
  "durationMinutes" INTEGER NOT NULL DEFAULT 30,
  "meetingUrl" TEXT NOT NULL,
  "notes" TEXT NOT NULL DEFAULT '',
  "status" "DefenceStatus" NOT NULL DEFAULT 'SCHEDULED',
  "outcome" "DefenceOutcome",
  "scorePercent" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "defence_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "defence_courseId_scheduledAt_idx" ON "defence"("courseId", "scheduledAt");
CREATE INDEX "defence_userId_idx" ON "defence"("userId");
ALTER TABLE "defence" ADD CONSTRAINT "defence_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "defence" ADD CONSTRAINT "defence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "defence_assessor" (
  "defenceId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  CONSTRAINT "defence_assessor_pkey" PRIMARY KEY ("defenceId", "userId")
);
ALTER TABLE "defence_assessor" ADD CONSTRAINT "defence_assessor_defenceId_fkey" FOREIGN KEY ("defenceId") REFERENCES "defence"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "defence_assessor" ADD CONSTRAINT "defence_assessor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "defence_assessment" (
  "id" TEXT NOT NULL,
  "defenceId" TEXT NOT NULL,
  "assessorId" TEXT NOT NULL,
  "scorePercent" INTEGER NOT NULL,
  "comment" TEXT NOT NULL DEFAULT '',
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "defence_assessment_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "defence_assessment_defenceId_assessorId_key" ON "defence_assessment"("defenceId", "assessorId");
ALTER TABLE "defence_assessment" ADD CONSTRAINT "defence_assessment_defenceId_fkey" FOREIGN KEY ("defenceId") REFERENCES "defence"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "defence_assessment" ADD CONSTRAINT "defence_assessment_assessorId_fkey" FOREIGN KEY ("assessorId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "defence_score" (
  "id" TEXT NOT NULL,
  "assessmentId" TEXT NOT NULL,
  "criterion" TEXT NOT NULL,
  "maxPoints" INTEGER NOT NULL,
  "points" INTEGER NOT NULL,
  "comment" TEXT NOT NULL DEFAULT '',
  "position" INTEGER NOT NULL,
  CONSTRAINT "defence_score_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "defence_score_assessmentId_idx" ON "defence_score"("assessmentId");
ALTER TABLE "defence_score" ADD CONSTRAINT "defence_score_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "defence_assessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
