"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/modules/auth/client";

const input = "w-full rounded-md border border-slate-300 bg-white px-3 py-2";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isSignUp = mode === "sign-up";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));

    try {
      const result = isSignUp
        ? await authClient.signUp.email({
            name: String(form.get("name")),
            email,
            password,
          })
        : await authClient.signIn.email({ email, password });

      if (result.error) {
        setError(
          result.error.message ?? "Something went wrong. Please try again.",
        );
        setPending(false);
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError(
        "Could not reach the server. Check your connection and try again.",
      );
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <h1 className="mb-6 text-2xl font-semibold">
        {isSignUp ? "Create your account" : "Sign in"}
      </h1>
      <form method="post" onSubmit={onSubmit} className="space-y-4">
        {isSignUp && (
          <label className="block space-y-1">
            <span className="text-sm">Full name</span>
            <input className={input} name="name" autoComplete="name" required />
          </label>
        )}
        <label className="block space-y-1">
          <span className="text-sm">Email</span>
          <input
            className={input}
            name="email"
            type="email"
            autoComplete="email"
            required
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm">Password</span>
          <input
            className={input}
            name="password"
            type="password"
            autoComplete={isSignUp ? "new-password" : "current-password"}
            minLength={isSignUp ? 8 : undefined}
            required
          />
        </label>
        {!isSignUp && (
          <p className="text-right text-sm">
            <Link className="underline" href="/forgot-password">
              Forgot your password?
            </Link>
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <button
          disabled={pending}
          className="w-full rounded-md bg-slate-900 px-4 py-2 text-white disabled:opacity-50"
        >
          {pending ? "Please wait..." : isSignUp ? "Create account" : "Sign in"}
        </button>
      </form>
      <p className="mt-4 text-sm text-slate-600">
        {isSignUp ? "Already have an account? " : "New here? "}
        <Link className="underline" href={isSignUp ? "/sign-in" : "/sign-up"}>
          {isSignUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </main>
  );
}
