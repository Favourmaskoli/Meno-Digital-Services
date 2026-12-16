import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/modules/auth/guards";
import { formatPrice } from "@/modules/courses/format";
import { listRecentPayments } from "@/modules/payments/queries";

export default async function Page() {
  const user = await requireRole("ADMIN");
  const payments = await listRecentPayments();

  return (
    <DashboardShell title="Payments" name={user.name}>
      <Link href="/admin" className="text-sm underline">
        Back to courses
      </Link>
      {payments.length === 0 ? (
        <p className="text-slate-600">No payments yet.</p>
      ) : (
        <ul className="space-y-3">
          {payments.map((p) => (
            <li key={p.id} className="panel space-y-1 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-semibold">
                  {formatPrice(p.amountKobo)} for {p.course.title}
                </span>
                <span
                  className={
                    p.status === "REVIEW" ? "font-semibold text-red-700" : ""
                  }
                >
                  {p.status === "REVIEW"
                    ? "needs review"
                    : p.status.toLowerCase()}
                </span>
              </div>
              <p className="text-slate-600">
                {p.user.name} ({p.user.email}),{" "}
                {p.createdAt.toLocaleDateString("en-GB", {
                  timeZone: "Africa/Lagos",
                })}
              </p>
              <p className="break-all text-slate-500">{p.reference}</p>
            </li>
          ))}
        </ul>
      )}
    </DashboardShell>
  );
}
