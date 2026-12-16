import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6">
      <h1 className="text-4xl font-semibold">Meno Digital Services</h1>
      <p className="text-lg text-slate-600">
        Digital services for businesses, and practical digital marketing
        training through Meno Digital Academy.
      </p>
      <div className="flex gap-3">
        <Link
          href="/sign-up"
          className="rounded-md bg-slate-900 px-4 py-2 text-white"
        >
          Create account
        </Link>
        <Link
          href="/sign-in"
          className="rounded-md border border-slate-300 px-4 py-2"
        >
          Sign in
        </Link>
      </div>
    </main>
  );
}
