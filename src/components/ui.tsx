import Link from "next/link";

export type Tone = "green" | "amber" | "red" | "blue" | "grey";

/** A small coloured status label. Always pair the colour with the words, never colour alone. */
export function Badge({
  tone = "grey",
  children,
}: {
  tone?: Tone;
  children: React.ReactNode;
}) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

/** Common statuses used across the app, so they look the same everywhere. */
const statusTones: Record<string, { tone: Tone; label: string }> = {
  PUBLISHED: { tone: "green", label: "Published" },
  DRAFT: { tone: "grey", label: "Draft" },
  COMPLETED: { tone: "green", label: "Completed" },
  PASSED: { tone: "green", label: "Passed" },
  SUBMITTED: { tone: "blue", label: "Submitted" },
  PENDING: { tone: "amber", label: "Pending" },
  NEEDS_WORK: { tone: "amber", label: "Needs changes" },
  FAILED: { tone: "red", label: "Not passed" },
  OVERDUE: { tone: "red", label: "Overdue" },
  CANCELLED: { tone: "grey", label: "Cancelled" },
  SCHEDULED: { tone: "blue", label: "Scheduled" },
  READY: { tone: "green", label: "Ready" },
  ERRORED: { tone: "red", label: "Failed" },
  PROCESSING: { tone: "amber", label: "Processing" },
};

export function StatusBadge({ status }: { status: string }) {
  const s = statusTones[status] ?? { tone: "grey" as Tone, label: status };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function ProgressBar({
  done,
  total,
  label,
}: {
  done: number;
  total: number;
  label?: string;
}) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div>
      <div
        className="progress"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? "Progress"}
      >
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** A friendly message with an optional next step, for lists and pages with nothing in them yet. */
export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: { href: string; label: string };
}) {
  return (
    <div className="empty">
      <p className="font-semibold text-ink">{title}</p>
      {children && <p className="muted max-w-md text-sm">{children}</p>}
      {action && (
        <Link href={action.href} className="btn btn-primary btn-small mt-2">
          {action.label}
        </Link>
      )}
    </div>
  );
}
