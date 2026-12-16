import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/modules/auth/guards";

export default async function Page() {
  const user = await requireRole("STUDENT");
  return (
    <DashboardShell title="Student dashboard" name={user.name}>
      <p className="text-slate-600">
        Your courses will appear here once enrollment opens.{" "}
        <Link href="/academy" className="underline">
          Browse courses
        </Link>
      </p>
    </DashboardShell>
  );
}
