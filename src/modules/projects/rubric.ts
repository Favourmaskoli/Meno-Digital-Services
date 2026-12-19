import "server-only";
import { db } from "@/lib/db";

export type RubricLine = {
  name: string;
  description: string;
  maxPoints: number;
};

/** Last resort if the admin default rubric is missing. Adds up to 100. */
export const defaultRubric: RubricLine[] = [
  {
    name: "Idea Quality",
    description: "The idea is original, relevant and worth pursuing.",
    maxPoints: 20,
  },
  {
    name: "Problem Understanding",
    description:
      "Shows a clear understanding of the problem being solved and who it is for.",
    maxPoints: 15,
  },
  {
    name: "Quality of Solution",
    description: "The solution answers the problem well and is complete.",
    maxPoints: 25,
  },
  {
    name: "Technical Implementation",
    description: "The work is built correctly, using what the course taught.",
    maxPoints: 20,
  },
  {
    name: "Communication and Confidence",
    description: "Explains the work clearly and with confidence on video.",
    maxPoints: 10,
  },
  {
    name: "Creativity and Originality",
    description: "Brings fresh thinking and personal input to the work.",
    maxPoints: 10,
  },
];

export async function rubricFor(courseId: string): Promise<RubricLine[]> {
  const rows = await db.rubricCriterion.findMany({
    where: { courseId },
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
  if (rows.length) return rows;
  return adminDefaultRubric();
}

/** The rubric admins set for all courses without their own (Admin, Settings). */
export async function adminDefaultRubric(): Promise<RubricLine[]> {
  const rows = await db.defaultRubricCriterion.findMany({
    orderBy: [{ position: "asc" }, { id: "asc" }],
  });
  return rows.length ? rows : defaultRubric;
}

export const isCustomRubric = async (courseId: string) =>
  (await db.rubricCriterion.count({ where: { courseId } })) > 0;
