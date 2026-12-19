const naira = new Intl.NumberFormat("en-NG", { maximumFractionDigits: 0 });

export function formatPrice(kobo: number) {
  return `₦${naira.format(kobo / 100)}`;
}

export function formatAccess(days: number | null) {
  return days === null ? "Lifetime access" : `${days} days of access`;
}

export const levelLabels = {
  BEGINNER: "Beginner",
  INTERMEDIATE: "Intermediate",
  ADVANCED: "Advanced",
  ALL_LEVELS: "All levels",
} as const;

export function formatDuration(weeks: number) {
  return weeks === 1 ? "1 week" : `${weeks} weeks`;
}
