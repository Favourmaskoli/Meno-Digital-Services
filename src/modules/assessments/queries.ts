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
 * What a student needs for a certificate. Lessons, assignments and projects
 * added after the student enrolled don't count against them. Weekly projects
 * only count while the course has that requirement switched on.
 */
export async function getRequirements(
  userId: string,
  enrollment: { courseId: string; enrolledAt: Date },
) {
  const { courseId, enrolledAt } = enrollment;
  const before = { required: true, createdAt: { lte: enrolledAt } };
  const lessonWhere = { ...before, module: { courseId } };
  const assignmentWhere = { ...before, courseId };
  const projectWhere = { ...before, courseId };

  const [
    course,
    lessons,
    lessonsDone,
    assignments,
    assignmentsPassed,
    projects,
    projectsPassed,
    passedAttempt,
  ] = await Promise.all([
    db.course.findUniqueOrThrow({
      where: { id: courseId },
      select: {
        requireProjects: true,
        requireGrandProject: true,
        requireDefence: true,
        grandProject: { select: { id: true, createdAt: true } },
      },
    }),
    db.lesson.count({ where: lessonWhere }),
    db.lessonProgress.count({ where: { userId, lesson: lessonWhere } }),
    db.assignment.count({ where: assignmentWhere }),
    db.submission.count({
      where: { userId, status: "PASSED", assignment: assignmentWhere },
    }),
    db.project.count({ where: projectWhere }),
    db.projectSubmission.count({
      where: { userId, status: "PASSED", project: projectWhere },
    }),
    db.attempt.findFirst({
      where: { userId, courseId, passed: true },
      select: { id: true },
    }),
  ]);

  const projectsOk = !course.requireProjects || projectsPassed >= projects;

  // Like projects, the Grand Project only counts for students who enrolled after it existed.
  const grandApplies =
    course.requireGrandProject &&
    course.grandProject !== null &&
    course.grandProject.createdAt <= enrolledAt;
  const defenceApplies = grandApplies && course.requireDefence;
  const [grandPassed, defencePassed] = await Promise.all([
    course.grandProject
      ? db.grandProjectSubmission.count({
          where: {
            userId,
            status: "PASSED",
            grandProjectId: course.grandProject.id,
          },
        })
      : Promise.resolve(0),
    db.defence.count({ where: { userId, courseId, outcome: "PASSED" } }),
  ]);
  const grandOk = !grandApplies || grandPassed > 0;
  const defenceOk = !defenceApplies || defencePassed > 0;
  return {
    grandProjectApplies: grandApplies,
    defenceApplies,
    grandProjectPassed: grandPassed > 0,
    defencePassed: defencePassed > 0,
    lessons,
    lessonsDone,
    assignments,
    assignmentsPassed,
    projects,
    projectsPassed,
    requireProjects: course.requireProjects,
    finalPassed: Boolean(passedAttempt),
    complete:
      lessonsDone >= lessons &&
      assignmentsPassed >= assignments &&
      projectsOk &&
      grandOk &&
      defenceOk &&
      Boolean(passedAttempt),
  };
}
