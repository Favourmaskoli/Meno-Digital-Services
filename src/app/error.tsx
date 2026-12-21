"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-2xl font-bold text-navy">Something went wrong</h1>
      <p className="muted">
        We couldn&apos;t load this page. This is often a short connection
        problem. Your work has not been lost. Try again in a moment.
      </p>
      <button onClick={reset} className="btn btn-primary mt-2">
        Try again
      </button>
    </main>
  );
}
