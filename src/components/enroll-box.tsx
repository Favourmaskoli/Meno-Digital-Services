import { headers } from "next/headers";
import Link from "next/link";
import { ActionButton } from "@/components/forms";
import { VerifyEmailButton } from "@/components/verify-email-button";
import { env } from "@/lib/env";
import { auth } from "@/modules/auth/server";
import { isActive } from "@/modules/enrollments/access";
import { findEnrollment } from "@/modules/enrollments/queries";
import { startCheckout } from "@/modules/payments/actions";

const note =
  "rounded-2xl bg-white/10 px-4 py-3 text-center text-sm font-semibold";

export async function EnrollBox({
  courseId,
  slug,
}: {
  courseId: string;
  slug: string;
}) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return (
      <div className="space-y-3">
        <Link href="/sign-up" className="btn btn-sun w-full">
          Create an account to enroll
        </Link>
        <p className="text-center text-sm">
          Already registered?{" "}
          <Link href="/sign-in" className="underline">
            Log in
          </Link>
        </p>
      </div>
    );
  }

  const { user } = session;
  if (user.role !== "STUDENT")
    return <p className={note}>Only student accounts can enroll</p>;

  const enrollment = await findEnrollment(user.id, courseId);
  if (enrollment && isActive(enrollment)) {
    return (
      <Link href={`/student/courses/${slug}`} className="btn btn-sun w-full">
        Go to course
      </Link>
    );
  }

  if (!env.PAYSTACK_SECRET_KEY)
    return <p className={note}>Enrollment opens soon</p>;

  if (!user.emailVerified) {
    return (
      <div className="space-y-3 rounded-2xl bg-white p-4 text-ink">
        <p className="text-sm">Verify your email address before you enroll.</p>
        <VerifyEmailButton email={user.email} />
      </div>
    );
  }

  return (
    <div className="[&>span]:flex [&>span]:w-full [&>span]:flex-col">
      <ActionButton
        action={startCheckout.bind(null, courseId)}
        className="btn btn-sun w-full"
      >
        {enrollment ? "Renew with Paystack" : "Enroll with Paystack"}
      </ActionButton>
    </div>
  );
}
