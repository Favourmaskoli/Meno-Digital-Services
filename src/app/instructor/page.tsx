import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/modules/auth/guards";

export default async function Page() {
  const user = await requireRole("INSTRUCTOR");
  return <DashboardShell title="Instructor dashboard" name={user.name} />;
}
