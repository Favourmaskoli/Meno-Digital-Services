-- Planned course length (separate from "accessDays") and the weekly-project requirement.
ALTER TABLE "course"
    ADD COLUMN "durationWeeks" INTEGER NOT NULL DEFAULT 4,
    ADD COLUMN "requireProjects" BOOLEAN NOT NULL DEFAULT true;

-- Which week of the schedule a module belongs to (optional).
ALTER TABLE "module" ADD COLUMN "weekNumber" INTEGER;

CREATE TABLE "project" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "weekNumber" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "objectives" TEXT NOT NULL DEFAULT '',
    "instructions" TEXT NOT NULL DEFAULT '',
    "deliverables" TEXT NOT NULL DEFAULT '',
    "submissionRequirements" TEXT NOT NULL DEFAULT '',
    "dueAfterDays" INTEGER NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "project_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "project_submission" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "text" TEXT NOT NULL DEFAULT '',
    "link" TEXT NOT NULL DEFAULT '',
    "status" "SubmissionStatus" NOT NULL DEFAULT 'SUBMITTED',
    "feedback" TEXT NOT NULL DEFAULT '',
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "gradedAt" TIMESTAMP(3),
    CONSTRAINT "project_submission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "certificate" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "studentName" TEXT NOT NULL,
    "courseTitle" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3) NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "certificate_pkey" PRIMARY KEY ("id")
);

-- One row, id 'main'. Empty values show clearly marked placeholders on certificates.
CREATE TABLE "certificate_setting" (
    "id" TEXT NOT NULL,
    "signatoryName" TEXT NOT NULL DEFAULT '',
    "signatoryTitle" TEXT NOT NULL DEFAULT '',
    "signatureUrl" TEXT NOT NULL DEFAULT '',
    "logoUrl" TEXT NOT NULL DEFAULT '',
    CONSTRAINT "certificate_setting_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "project_courseId_weekNumber_idx" ON "project"("courseId", "weekNumber");
CREATE UNIQUE INDEX "project_submission_projectId_userId_key" ON "project_submission"("projectId", "userId");
CREATE INDEX "project_submission_userId_idx" ON "project_submission"("userId");
CREATE UNIQUE INDEX "certificate_number_key" ON "certificate"("number");
CREATE UNIQUE INDEX "certificate_userId_courseId_key" ON "certificate"("userId", "courseId");
CREATE INDEX "certificate_courseId_idx" ON "certificate"("courseId");

ALTER TABLE "project" ADD CONSTRAINT "project_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_submission" ADD CONSTRAINT "project_submission_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_submission" ADD CONSTRAINT "project_submission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "certificate" ADD CONSTRAINT "certificate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "certificate" ADD CONSTRAINT "certificate_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
