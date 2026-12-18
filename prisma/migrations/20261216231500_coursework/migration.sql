CREATE TYPE "SubmissionStatus" AS ENUM ('SUBMITTED', 'PASSED', 'NEEDS_WORK');

ALTER TABLE "course"
    ADD COLUMN "passMark" INTEGER NOT NULL DEFAULT 70,
    ADD COLUMN "maxAttempts" INTEGER NOT NULL DEFAULT 3;

ALTER TABLE "enrollment" ADD COLUMN "extraAttempts" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "assignment" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "instructions" TEXT NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "assignment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "submission" (
    "id" TEXT NOT NULL,
    "assignmentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "text" TEXT NOT NULL DEFAULT '',
    "link" TEXT NOT NULL DEFAULT '',
    "status" "SubmissionStatus" NOT NULL DEFAULT 'SUBMITTED',
    "feedback" TEXT NOT NULL DEFAULT '',
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "gradedAt" TIMESTAMP(3),
    CONSTRAINT "submission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "question" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "options" TEXT[],
    "correctIndex" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "question_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "attempt" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "scorePercent" INTEGER NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "attempt_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "assignment_courseId_idx" ON "assignment"("courseId");
CREATE UNIQUE INDEX "submission_assignmentId_userId_key" ON "submission"("assignmentId", "userId");
CREATE INDEX "submission_userId_idx" ON "submission"("userId");
CREATE INDEX "question_courseId_idx" ON "question"("courseId");
CREATE INDEX "attempt_userId_courseId_idx" ON "attempt"("userId", "courseId");
CREATE INDEX "attempt_courseId_idx" ON "attempt"("courseId");

ALTER TABLE "assignment" ADD CONSTRAINT "assignment_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "submission" ADD CONSTRAINT "submission_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "assignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "submission" ADD CONSTRAINT "submission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "question" ADD CONSTRAINT "question_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "attempt" ADD CONSTRAINT "attempt_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "attempt" ADD CONSTRAINT "attempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
