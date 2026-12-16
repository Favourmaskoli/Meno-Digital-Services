"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/modules/auth/client";

export function DashboardShell({
  title,
  name,
  children,
}: {
  title: string;
  name: string;
  children?: React.ReactNode;
}) {
  const router = useRouter();

  async function signOut() {
    const { error } = await authClient.signOut();
    if (error) return;
    router.replace("/sign-in");
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 text-2xl font-semibold">{title}</h1>
        <div className="flex gap-2">
          <Link href="/academy" className="btn btn-outline">
            View website
          </Link>
          <button onClick={signOut} className="btn btn-outline">
            Sign out
          </button>
        </div>
      </header>
      <p className="mt-2 text-slate-600">Signed in as {name}</p>
      <div className="mt-8 space-y-8">{children}</div>
    </main>
  );
}
