/** How a defence is marked. Every assessor marks every line. Adds up to 100. */
export const defenceRubric = [
  { name: "Understanding of the project", maxPoints: 25 },
  { name: "Technical depth", maxPoints: 25 },
  { name: "Answers to questions", maxPoints: 20 },
  { name: "Communication and confidence", maxPoints: 15 },
  { name: "Ownership and originality", maxPoints: 15 },
];

/** The average of the assessors' totals must reach this to pass the defence. */
export const defencePassPercent = 60;

/** Defences are scheduled and shown in Nigerian time (West Africa Time, UTC+1, no daylight saving). */
export const defenceZone = "Africa/Lagos";
