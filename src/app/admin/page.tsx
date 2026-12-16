import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/modules/auth/guards";

export default async function Page() {
  const user = await requireRole("ADMIN");
  return <DashboardShell title="Admin dashboard" name={user.name} />;
}
