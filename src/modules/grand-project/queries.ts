import "server-only";
import { db } from "@/lib/db";

export const getGrandProject = (courseId: string) =>
  db.grandProject.findUnique({ where: { courseId } });

export function listGrandSubmissionsForStaff(grandProjectId: string) {
  return db.grandProjectSubmission.findMany({
    where: { grandProjectId, handedInAt: { not: null } },
    orderBy: { submittedAt: "asc" },
    include: {
      user: { select: { id: true, name: true, email: true } },
      video: true,
    },
  });
}

export function getOwnGrandSubmission(grandProjectId: string, userId: string) {
  return db.grandProjectSubmission.findUnique({
    where: { grandProjectId_userId: { grandProjectId, userId } },
    include: { video: true },
  });
}

const defenceInclude = {
  user: { select: { id: true, name: true, email: true } },
  assessors: { include: { user: { select: { id: true, name: true } } } },
  assessments: {
    include: {
      assessor: { select: { id: true, name: true } },
      scores: { orderBy: { position: "asc" as const } },
    },
  },
};

export function listDefencesForStaff(courseId: string) {
  return db.defence.findMany({
    where: { courseId },
    orderBy: { scheduledAt: "asc" },
    include: defenceInclude,
  });
}

export function listDefencesForStudent(userId: string, courseId: string) {
  return db.defence.findMany({
    where: { userId, courseId },
    orderBy: { scheduledAt: "asc" },
    include: defenceInclude,
  });
}

/** People who can mark a defence: the course's instructors and every admin. */
export async function listAssessorChoices(courseId: string) {
  return db.user.findMany({
    where: {
      OR: [
        { role: "ADMIN" },
        { role: "INSTRUCTOR", teaching: { some: { courseId } } },
      ],
    },
    select: { id: true, name: true, role: true },
    orderBy: { name: "asc" },
  });
}

/** Students on the course who have handed in their Grand Project. */
export function listDefenceCandidates(grandProjectId: string) {
  return db.user.findMany({
    where: {
      grandSubmissions: { some: { grandProjectId, handedInAt: { not: null } } },
    },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });
}

export const isPastDate = (when: Date) => when.getTime() <= Date.now();
