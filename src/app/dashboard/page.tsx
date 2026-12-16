import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/modules/auth/server";
import { homeFor, type Role } from "@/modules/users/roles";

export default async function DashboardRedirect() {
  const session = await auth.api.getSession({ headers: await headers() });
  redirect(session ? homeFor(session.user.role as Role) : "/sign-in");
}
