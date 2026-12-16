export type Role = "STUDENT" | "INSTRUCTOR" | "ADMIN";

const homes: Record<Role, string> = {
  STUDENT: "/student",
  INSTRUCTOR: "/instructor",
  ADMIN: "/admin",
};

export function homeFor(role: Role) {
  return homes[role];
}
