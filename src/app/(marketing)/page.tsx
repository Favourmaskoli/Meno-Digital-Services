import Link from "next/link";

// Replace this copy with your real services when you have them.
export default function HomePage() {
  return (
    <>
      <section className="bg-navy text-white">
        <div className="wrap py-20 md:py-28">
          <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight text-balance md:text-6xl">
            Digital marketing for your business, and the skills to do it
            yourself
          </h1>
          <p className="mt-6 max-w-xl text-lg text-blue-100">
            Meno Digital Services helps businesses grow online. Meno Digital
            Academy trains the people who want to do that work.
          </p>
          <Link href="/academy" className="btn btn-sun mt-8 !px-7 !py-3">
            Explore the Academy
          </Link>
        </div>
      </section>
      <section className="wrap grid gap-10 py-16 md:grid-cols-2 md:py-20">
        <div>
          <h2 className="text-2xl font-bold">For businesses</h2>
          <p className="mt-3 max-w-md text-slate-600">
            Our digital services for businesses will be listed here soon.
          </p>
        </div>
        <div>
          <h2 className="text-2xl font-bold">For learners</h2>
          <p className="mt-3 max-w-md text-slate-600">
            Online digital marketing courses with recorded lessons, live classes
            and a certificate when you finish and pass.
          </p>
          <Link href="/academy" className="btn btn-primary mt-5">
            See the courses
          </Link>
        </div>
      </section>
    </>
  );
}
