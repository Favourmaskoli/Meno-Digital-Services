import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { auth } from "@/modules/auth/server";

export async function assertCanEditCurriculum(courseId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  if (session.user.role === "ADMIN") return;
  if (session.user.role === "INSTRUCTOR") {
    const assigned = await db.courseInstructor.findUnique({
      where: { courseId_userId: { courseId, userId: session.user.id } },
    });
    if (assigned) return;
  }
  throw new Error("You are not allowed to edit this course.");
}
