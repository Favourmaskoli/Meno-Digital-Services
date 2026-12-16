const DAY = 24 * 60 * 60 * 1000;

export function isActive(
  enrollment: { expiresAt: Date | null },
  now = new Date(),
) {
  return enrollment.expiresAt === null || enrollment.expiresAt > now;
}

/** New expiry after adding `days`. Time still remaining is kept; expired access restarts today. */
export function addAccess(
  current: Date | null | undefined,
  days: number | null,
  now = new Date(),
) {
  if (days === null || current === null) return null;
  const from = current && current > now ? current : now;
  return new Date(from.getTime() + days * DAY);
}

export function formatExpiry(expiresAt: Date | null) {
  if (expiresAt === null) return "Lifetime access";
  const date = expiresAt.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  });
  return isActive({ expiresAt })
    ? `Access until ${date}`
    : `Access ended on ${date}`;
}
