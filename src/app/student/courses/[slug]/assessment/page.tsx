import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { ActionForm } from "@/components/forms";
import { db } from "@/lib/db";
import { requireRole } from "@/modules/auth/guards";
import { submitAssessment } from "@/modules/assessments/actions";
import {
  fingerprint,
  listQuestionsWithAnswers,
} from "@/modules/assessments/queries";
import { isActive } from "@/modules/enrollments/access";
import { getEnrolledCourse } from "@/modules/enrollments/queries";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await requireRole("STUDENT");
  const { slug } = await params;
  const enrollment = await getEnrolledCourse(user.id, slug);
  if (!enrollment || !isActive(enrollment)) notFound();
  const { course } = enrollment;

  // Correct answers stay on the server. Only prompts and options are rendered below.
  const [questions, attempts] = await Promise.all([
    listQuestionsWithAnswers(course.id),
    db.attempt.findMany({
      where: { userId: user.id, courseId: course.id },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const passed = attempts.some((a) => a.passed);
  const allowed = course.maxAttempts + enrollment.extraAttempts;
  const left = Math.max(0, allowed - attempts.length);

  return (
    <DashboardShell title="Final assessment" name={user.name}>
      <Link href={`/student/courses/${slug}`} className="text-sm underline">
        Back to {course.title}
      </Link>
      {attempts.length > 0 && (
        <div className="panel">
          <h2 className="font-semibold">Your attempts</h2>
          <ol className="mt-2 space-y-1 text-sm">
            {attempts.map((a, i) => (
              <li key={a.id}>
                Attempt {i + 1}: {a.scorePercent}%,{" "}
                {a.passed ? "passed" : "not passed"}
              </li>
            ))}
          </ol>
        </div>
      )}
      {passed ? (
        <p className="panel !border-green-300 !bg-green-50 font-semibold">
          You passed the final assessment.
        </p>
      ) : questions.length === 0 ? (
        <p className="panel text-slate-600">
          The final assessment isn&apos;t ready yet.
        </p>
      ) : left === 0 ? (
        <p className="panel !border-amber-300 !bg-amber-50">
          You&apos;ve used all your attempts. Contact Meno Digital Academy if
          you&apos;d like another one.
        </p>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            You need {course.passMark}% to pass. You have {left}{" "}
            {left === 1 ? "attempt" : "attempts"} left.
          </p>
          <ActionForm
            key={attempts.length}
            action={submitAssessment.bind(
              null,
              course.id,
              fingerprint(questions),
            )}
            submit="Submit answers"
            className="space-y-5"
          >
            {questions.map((q, i) => (
              <fieldset key={q.id} className="panel">
                <legend className="sr-only">Question {i + 1}</legend>
                <p className="font-medium">
                  {i + 1}. {q.prompt}
                </p>
                <div className="mt-3 space-y-2">
                  {q.options.map((option, n) => (
                    <label key={n} className="flex items-start gap-3 text-sm">
                      <input
                        type="radio"
                        name={`q:${q.id}`}
                        value={n}
                        required
                        className="mt-1"
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </ActionForm>
        </>
      )}
    </DashboardShell>
  );
}
