import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="badge badge-grey">404</p>
      <h1 className="text-2xl font-bold text-navy">Page not found</h1>
      <p className="muted">
        This page doesn&apos;t exist, or you don&apos;t have access to it.
      </p>
      <Link href="/dashboard" className="btn btn-primary mt-2">
        Go to my dashboard
      </Link>
    </main>
  );
}
