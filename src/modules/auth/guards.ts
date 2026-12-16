import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/modules/auth/server";
import { homeFor, type Role } from "@/modules/users/roles";

/** Call at the top of every protected page, server action and route handler. */
export async function requireRole(role: Role) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");

  const actual = session.user.role as Role;
  if (actual !== role) redirect(homeFor(actual));

  return session.user;
}
