import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import {
  formatAccess,
  formatPrice,
  levelLabels,
} from "@/modules/courses/format";
import { listPublishedCourses } from "@/modules/courses/queries";

export const metadata = { title: "Meno Digital Academy" };

const steps = [
  [
    "Choose a course",
    "Each course is bought on its own, so you only pay for what you want.",
  ],
  ["Pay securely", "Checkout will run on Paystack, in naira."],
  [
    "Learn",
    "Start any day. Watch recorded lessons and join scheduled live classes.",
  ],
  [
    "Pass",
    "Complete the required lessons and assignments, then pass the final assessment.",
  ],
  ["Get certified", "Receive your Meno Digital Academy certificate."],
];

const included = [
  [
    "Recorded video lessons",
    "Learn at your own pace and rewatch while your access lasts.",
  ],
  ["Live online classes", "Scheduled sessions with your instructors."],
  [
    "Assignments",
    "Practise on real marketing tasks and have your work graded.",
  ],
];

const faqs = [
  [
    "When can I start?",
    "Any day. There are no intakes to wait for, and your access period starts on the day you enroll.",
  ],
  [
    "How long do I have access?",
    "It depends on the course. The access period is shown on each course before you pay.",
  ],
  ["Do I pay once for everything?", "No. Each course is paid for separately."],
  [
    "How do I get a certificate?",
    "Complete the required lessons and assignments, and pass the course's final assessment.",
  ],
];

export default async function AcademyPage() {
  await connection();
  const courses = await listPublishedCourses();

  return (
    <>
      <section className="overflow-hidden bg-navy text-white">
        <div className="wrap grid items-center gap-10 py-14 md:grid-cols-[1.1fr_1fr] md:py-20">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight text-balance md:text-5xl">
              Transform your career with digital marketing skills
            </h1>
            <p className="mt-5 max-w-md text-lg text-blue-100">
              Practical online courses with recorded lessons, live classes and a
              certificate when you pass.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#courses" className="btn btn-sun !px-7 !py-3">
                Browse courses
              </a>
              <a
                href="#how"
                className="btn border border-white/40 !py-3 hover:bg-white/10"
              >
                How it works
              </a>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-lg">
            <Image
              src="/academy-hero.png"
              alt="A Meno Digital Academy student working on a laptop"
              width={516}
              height={391}
              priority
              className="h-auto w-full rounded-t-[10rem] rounded-b-2xl"
            />
            <p className="absolute -bottom-3 left-3 -rotate-3 rounded-2xl bg-sun px-5 py-2 text-lg font-extrabold text-ink">
              Learn. Apply. Grow.
            </p>
          </div>
        </div>
      </section>

      <section id="courses" className="wrap py-16 md:py-20">
        <h2 className="text-3xl font-bold tracking-tight">
          Digital marketing courses
        </h2>
        {courses.length === 0 ? (
          <p className="mt-6 text-slate-600">
            Our first courses are being prepared. Check back soon.
          </p>
        ) : (
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <li key={course.id}>
                <Link
                  href={`/academy/courses/${course.slug}`}
                  className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 transition-colors hover:border-brand"
                >
                  <span className="text-sm text-brand">
                    {levelLabels[course.level]}
                  </span>
                  <h3 className="mt-2 text-xl font-bold">{course.title}</h3>
                  <p className="mt-2 text-slate-600">{course.summary}</p>
                  {course.instructors.length > 0 && (
                    <p className="mt-3 text-sm text-slate-600">
                      With{" "}
                      {course.instructors.map((i) => i.user.name).join(", ")}
                    </p>
                  )}
                  <div className="mt-auto flex flex-wrap items-baseline justify-between gap-2 pt-6">
                    <span className="text-2xl font-extrabold text-navy">
                      {formatPrice(course.priceKobo)}
                    </span>
                    <span className="text-sm text-slate-600">
                      {formatAccess(course.accessDays)}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="how" className="bg-white">
        <div className="wrap py-16 md:py-20">
          <h2 className="text-3xl font-bold tracking-tight">How it works</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-5 md:gap-5">
            {steps.map(([title, body], i) => (
              <li key={title} className="border-t-4 border-sun pt-4">
                <span className="text-sm font-semibold text-brand">
                  {i + 1}
                </span>
                <h3 className="mt-1 font-bold">{title}</h3>
                <p className="mt-2 text-sm text-slate-600">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="wrap grid items-center gap-12 py-16 md:grid-cols-2 md:py-20">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">What you get</h2>
          <dl className="mt-8 space-y-6">
            {included.map(([term, detail]) => (
              <div key={term}>
                <dt className="font-bold">{term}</dt>
                <dd className="mt-1 text-slate-600">{detail}</dd>
              </div>
            ))}
          </dl>
        </div>
        <figure>
          <div className="rounded-xl border-8 border-navy bg-white p-8 text-center outline outline-4 outline-sun">
            <p className="text-sm font-semibold text-brand">
              Meno Digital Academy
            </p>
            <p className="mt-4 text-2xl font-extrabold text-navy">
              Certificate of completion
            </p>
            <p className="mt-6 text-sm text-slate-600">This certifies that</p>
            <p className="mx-auto mt-1 max-w-xs border-b border-slate-300 pb-2 text-xl font-semibold">
              Your name
            </p>
            <p className="mt-4 text-sm text-slate-600">
              has completed and passed
            </p>
            <p className="mt-1 font-semibold">Your course</p>
          </div>
          <figcaption className="mt-4 text-center text-sm text-slate-600">
            Sample certificate. The final design may change.
          </figcaption>
        </figure>
      </section>

      <section id="faq" className="bg-white">
        <div className="wrap max-w-3xl py-16 md:py-20">
          <h2 className="text-3xl font-bold tracking-tight">
            Common questions
          </h2>
          <div className="mt-8 divide-y divide-slate-200 border-y border-slate-200">
            {faqs.map(([q, a]) => (
              <details key={q} className="py-4">
                <summary className="cursor-pointer font-semibold">{q}</summary>
                <p className="mt-2 text-slate-600">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap py-16 text-center md:py-20">
        <h2 className="text-3xl font-bold tracking-tight text-balance">
          Find the course that fits your next step
        </h2>
        <a href="#courses" className="btn btn-primary mt-6 !px-7 !py-3">
          Browse courses
        </a>
      </section>
    </>
  );
}
