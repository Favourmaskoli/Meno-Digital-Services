import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/modules/auth/guards";

export default async function Page() {
  const user = await requireRole("STUDENT");
  return <DashboardShell title="Student dashboard" name={user.name} />;
}
