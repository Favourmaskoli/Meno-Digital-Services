-- Additive only: new column with a default, new tables, no existing data touched.
ALTER TABLE "video" ADD COLUMN "retentionHold" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "app_setting" (
  "id" TEXT NOT NULL,
  "weeklyVideoMaxMinutes" INTEGER NOT NULL DEFAULT 10,
  "grandVideoMaxMinutes" INTEGER NOT NULL DEFAULT 20,
  "videoRetentionMonths" INTEGER NOT NULL DEFAULT 12,
  "retentionWarningDays" INTEGER NOT NULL DEFAULT 30,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "app_setting_pkey" PRIMARY KEY ("id")
);
INSERT INTO "app_setting" ("id") VALUES ('main');

CREATE TABLE "default_rubric_criterion" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "maxPoints" INTEGER NOT NULL,
  "position" INTEGER NOT NULL,
  CONSTRAINT "default_rubric_criterion_pkey" PRIMARY KEY ("id")
);
INSERT INTO "default_rubric_criterion" ("id","name","description","maxPoints","position") VALUES
 ('dr1','Idea Quality','The idea is original, relevant and worth pursuing.',20,1),
 ('dr2','Problem Understanding','Shows a clear understanding of the problem being solved and who it is for.',15,2),
 ('dr3','Quality of Solution','The solution answers the problem well and is complete.',25,3),
 ('dr4','Technical Implementation','The work is built correctly, using what the course taught.',20,4),
 ('dr5','Communication and Confidence','Explains the work clearly and with confidence on video.',10,5),
 ('dr6','Creativity and Originality','Brings fresh thinking and personal input to the work.',10,6);

CREATE TABLE "retention_notice" (
  "videoId" TEXT NOT NULL,
  "dueAt" TIMESTAMP(3) NOT NULL,
  "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "retention_notice_pkey" PRIMARY KEY ("videoId","dueAt")
);

CREATE TABLE "retention_log" (
  "id" TEXT NOT NULL,
  "videoId" TEXT NOT NULL,
  "userId" TEXT,
  "courseId" TEXT,
  "reason" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "detail" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "retention_log_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "retention_log_createdAt_idx" ON "retention_log"("createdAt");
