import { headers } from "next/headers";
import { auth } from "@/modules/auth/server";
import { AppShell, type NavItem } from "./app-shell";

const nav: Record<string, NavItem[]> = {
  STUDENT: [
    { href: "/student", label: "My courses", match: ["/student/courses"] },
    { href: "/student/certificates", label: "Certificates" },
    { href: "/academy#courses", label: "Browse courses" },
  ],
  INSTRUCTOR: [
    {
      href: "/instructor",
      label: "My courses",
      match: ["/teach", "/instructor"],
    },
  ],
  ADMIN: [
    { href: "/admin", label: "Courses", match: ["/admin/courses", "/teach"] },
    { href: "/admin/payments", label: "Payments" },
    { href: "/admin/certificates", label: "Certificates" },
    { href: "/admin/video-usage", label: "Video usage" },
    { href: "/admin/settings", label: "Settings" },
  ],
};

const roleLabel: Record<string, string> = {
  STUDENT: "Student",
  INSTRUCTOR: "Instructor",
  ADMIN: "Administrator",
};

/** The frame around every signed-in page: sidebar on large screens, menu on small ones. */
export async function DashboardShell({
  title,
  name,
  children,
}: {
  title: string;
  name: string;
  children?: React.ReactNode;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  const role = session?.user.role ?? "STUDENT";
  return (
    <AppShell
      title={title}
      name={name}
      roleLabel={roleLabel[role] ?? "Member"}
      items={nav[role] ?? []}
    >
      {children}
    </AppShell>
  );
}
