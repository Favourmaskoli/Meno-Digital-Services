import "server-only";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";

const inOrder = [{ createdAt: "asc" as const }, { id: "asc" as const }];

export function listQuestionsWithAnswers(courseId: string) {
  return db.question.findMany({ where: { courseId }, orderBy: inOrder });
}

/** Changes whenever a question is added, removed or edited. */
export function fingerprint(
  questions: {
    id: string;
    prompt: string;
    options: string[];
    correctIndex: number;
  }[],
) {
  const data = questions.map((q) => [
    q.id,
    q.prompt,
    q.options,
    q.correctIndex,
  ]);
  return createHash("sha256").update(JSON.stringify(data)).digest("hex");
}

/**
 * What a student needs for a certificate. Lessons and assignments added after
 * the student enrolled don't count against them.
 */
export async function getRequirements(
  userId: string,
  enrollment: { courseId: string; enrolledAt: Date },
) {
  const { courseId, enrolledAt } = enrollment;
  const before = { required: true, createdAt: { lte: enrolledAt } };
  const lessonWhere = { ...before, module: { courseId } };
  const assignmentWhere = { ...before, courseId };

  const [lessons, lessonsDone, assignments, assignmentsPassed, passedAttempt] =
    await Promise.all([
      db.lesson.count({ where: lessonWhere }),
      db.lessonProgress.count({ where: { userId, lesson: lessonWhere } }),
      db.assignment.count({ where: assignmentWhere }),
      db.submission.count({
        where: { userId, status: "PASSED", assignment: assignmentWhere },
      }),
      db.attempt.findFirst({
        where: { userId, courseId, passed: true },
        select: { id: true },
      }),
    ]);

  return {
    lessons,
    lessonsDone,
    assignments,
    assignmentsPassed,
    finalPassed: Boolean(passedAttempt),
    complete:
      lessonsDone >= lessons &&
      assignmentsPassed >= assignments &&
      Boolean(passedAttempt),
  };
}
