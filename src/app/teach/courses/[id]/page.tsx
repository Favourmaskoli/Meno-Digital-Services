import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { ActionButton, ActionForm } from "@/components/forms";
import { db } from "@/lib/db";
import {
  addQuestion,
  deleteQuestion,
  updateAssessmentSettings,
  updateQuestion,
} from "@/modules/assessments/actions";
import { listQuestionsWithAnswers } from "@/modules/assessments/queries";
import {
  addAssignment,
  deleteAssignment,
  gradeSubmission,
  updateAssignment,
} from "@/modules/assignments/actions";
import { listAssignmentsForStaff } from "@/modules/assignments/queries";
import { auth } from "@/modules/auth/server";

type Assignment = { title: string; instructions: string; required: boolean };
type Question = { prompt: string; options: string[]; correctIndex: number };

function AssignmentFields({ value }: { value?: Assignment }) {
  return (
    <>
      <label className="field">
        <span>Assignment title</span>
        <input name="title" required defaultValue={value?.title} />
      </label>
      <label className="field">
        <span>Instructions for students</span>
        <textarea
          name="instructions"
          rows={4}
          required
          defaultValue={value?.instructions}
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="required"
          defaultChecked={value?.required ?? true}
        />
        Required for the certificate
      </label>
    </>
  );
}

function QuestionFields({ value }: { value?: Question }) {
  return (
    <>
      <label className="field">
        <span>Question</span>
        <textarea
          name="prompt"
          rows={2}
          required
          defaultValue={value?.prompt}
        />
      </label>
      <label className="field">
        <span>Answer options, one per line</span>
        <textarea
          name="options"
          rows={4}
          required
          defaultValue={value?.options.join("\n")}
        />
      </label>
      <label className="field max-w-60">
        <span>Which line is the correct answer? (1, 2, 3...)</span>
        <input
          name="correct"
          type="number"
          min={1}
          required
          defaultValue={value ? value.correctIndex + 1 : undefined}
        />
      </label>
    </>
  );
}

const statusLabels = {
  SUBMITTED: "Waiting for review",
  PASSED: "Passed",
  NEEDS_WORK: "Sent back for more work",
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  const { user } = session;
  const { id } = await params;

  const isAdmin = user.role === "ADMIN";
  const course = await db.course.findFirst({
    where: {
      id,
      ...(isAdmin ? {} : { instructors: { some: { userId: user.id } } }),
    },
  });
  if (!course || (!isAdmin && user.role !== "INSTRUCTOR")) notFound();

  const [assignments, questions] = await Promise.all([
    listAssignmentsForStaff(id),
    listQuestionsWithAnswers(id),
  ]);

  return (
    <DashboardShell title={`${course.title}: coursework`} name={user.name}>
      <Link
        href={isAdmin ? `/admin/courses/${id}` : `/instructor/courses/${id}`}
        className="text-sm underline"
      >
        Back to the course
      </Link>
      <Link href={`/teach/courses/${id}/projects`} className="btn btn-outline">
        Weekly projects
      </Link>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Assignments</h2>
        {assignments.length === 0 && (
          <p className="text-slate-600">No assignments yet.</p>
        )}
        {assignments.map((a) => (
          <div key={a.id} className="panel space-y-4" data-assignment={a.title}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">
                {a.title}
                {!a.required && (
                  <span className="ml-2 text-sm text-slate-500">
                    (optional)
                  </span>
                )}
              </h3>
              <ActionButton
                className="btn btn-outline btn-small"
                confirm={`Delete "${a.title}"? Students' work and grades for it will also be deleted. This can't be undone.`}
                action={deleteAssignment.bind(null, a.id)}
              >
                Delete
              </ActionButton>
            </div>
            <details>
              <summary className="cursor-pointer text-sm text-slate-600">
                Edit assignment
              </summary>
              <ActionForm
                action={updateAssignment.bind(null, a.id)}
                submit="Save assignment"
                className="mt-3 space-y-3"
              >
                <AssignmentFields value={a} />
              </ActionForm>
            </details>
            {a.submissions.length === 0 && (
              <p className="text-sm text-slate-600">No student work yet.</p>
            )}
            {a.submissions.map((s) => (
              <details
                key={s.id}
                className="rounded-lg border border-slate-200 p-3"
                data-submission={s.user.email}
              >
                <summary className="cursor-pointer text-sm">
                  <span className="font-medium">{s.user.name}</span>:{" "}
                  {statusLabels[s.status]}
                </summary>
                <div className="mt-3 space-y-3">
                  {s.text && (
                    <p className="text-sm whitespace-pre-line">{s.text}</p>
                  )}
                  {s.link && (
                    <p className="text-sm break-all">
                      <a
                        href={s.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline"
                      >
                        {s.link}
                      </a>
                    </p>
                  )}
                  <ActionForm
                    action={gradeSubmission.bind(
                      null,
                      s.id,
                      s.submittedAt.toISOString(),
                    )}
                    submit="Save grade"
                  >
                    <label className="field">
                      <span>Result</span>
                      <select
                        name="status"
                        defaultValue={s.status === "SUBMITTED" ? "" : s.status}
                      >
                        <option value="" disabled>
                          Choose a result
                        </option>
                        <option value="PASSED">Passed</option>
                        <option value="NEEDS_WORK">Needs more work</option>
                      </select>
                    </label>
                    <label className="field">
                      <span>Feedback for the student</span>
                      <textarea
                        name="feedback"
                        rows={3}
                        defaultValue={s.feedback}
                      />
                    </label>
                  </ActionForm>
                </div>
              </details>
            ))}
          </div>
        ))}
        <details className="panel">
          <summary className="cursor-pointer text-sm font-medium">
            Add an assignment
          </summary>
          <ActionForm
            action={addAssignment.bind(null, id)}
            submit="Add assignment"
            className="mt-3 space-y-3"
          >
            <AssignmentFields />
          </ActionForm>
        </details>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Final assessment</h2>
        {isAdmin ? (
          <ActionForm
            action={updateAssessmentSettings.bind(null, id)}
            submit="Save settings"
            className="panel space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="field">
                <span>Pass mark (%)</span>
                <input
                  name="passMark"
                  type="number"
                  min={1}
                  max={100}
                  defaultValue={course.passMark}
                />
              </label>
              <label className="field">
                <span>Attempts allowed</span>
                <input
                  name="maxAttempts"
                  type="number"
                  min={1}
                  max={100}
                  defaultValue={course.maxAttempts}
                />
              </label>
            </div>
          </ActionForm>
        ) : (
          <p className="text-sm text-slate-600">
            Pass mark {course.passMark}%, {course.maxAttempts} attempts. An
            admin can change this.
          </p>
        )}
        {questions.length === 0 && (
          <p className="text-slate-600">
            No questions yet. Students will see the assessment once you add
            some.
          </p>
        )}
        {questions.map((q, i) => (
          <div key={q.id} className="panel space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="min-w-0 font-medium">
                {i + 1}. {q.prompt}
              </p>
              <ActionButton
                className="btn btn-outline btn-small"
                confirm="Delete this question?"
                action={deleteQuestion.bind(null, q.id)}
              >
                Delete
              </ActionButton>
            </div>
            <ul className="space-y-1 text-sm">
              {q.options.map((o, n) => (
                <li
                  key={n}
                  className={
                    n === q.correctIndex ? "font-semibold text-green-800" : ""
                  }
                >
                  {n + 1}. {o}
                  {n === q.correctIndex && " (correct)"}
                </li>
              ))}
            </ul>
            <details>
              <summary className="cursor-pointer text-sm text-slate-600">
                Edit question
              </summary>
              <ActionForm
                action={updateQuestion.bind(null, q.id)}
                submit="Save question"
                className="mt-3 space-y-3"
              >
                <QuestionFields value={q} />
              </ActionForm>
            </details>
          </div>
        ))}
        <details className="panel">
          <summary className="cursor-pointer text-sm font-medium">
            Add a question
          </summary>
          <ActionForm
            action={addQuestion.bind(null, id)}
            submit="Add question"
            className="mt-3 space-y-3"
          >
            <QuestionFields />
          </ActionForm>
        </details>
      </section>
    </DashboardShell>
  );
}
