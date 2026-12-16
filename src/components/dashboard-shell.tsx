"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/modules/auth/client";

export function DashboardShell({
  title,
  name,
}: {
  title: string;
  name: string;
}) {
  const router = useRouter();

  async function signOut() {
    const { error } = await authClient.signOut();
    if (error) return;
    router.replace("/sign-in");
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <button
          onClick={signOut}
          className="rounded-md border border-slate-300 px-3 py-1.5"
        >
          Sign out
        </button>
      </header>
      <p className="mt-6 text-slate-600">
        Welcome, {name}. Features will appear here soon.
      </p>
    </main>
  );
}
