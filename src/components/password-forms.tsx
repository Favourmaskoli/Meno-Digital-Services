"use client";

import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/modules/auth/client";

function Shell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
      {children}
      <p className="mt-4 text-sm">
        <Link className="underline" href="/sign-in">
          Back to sign in
        </Link>
      </p>
    </main>
  );
}

export function ForgotPasswordForm() {
  const [state, setState] = useState<"idle" | "pending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setState("pending");
    const email = String(new FormData(event.currentTarget).get("email"));
    try {
      const result = await authClient.requestPasswordReset({
        email,
        redirectTo: "/reset-password",
      });
      if (!result.error) return setState("sent");
      setError(
        result.error.message || "Something went wrong. Please try again.",
      );
    } catch {
      setError(
        "Could not reach the server. Check your connection and try again.",
      );
    }
    setState("idle");
  }

  return (
    <Shell title="Reset your password">
      {state === "sent" ? (
        <p role="status">
          If that email address has an account, we&apos;ve sent it a reset link.
        </p>
      ) : (
        <form method="post" onSubmit={onSubmit} className="space-y-4">
          <label className="field">
            <span>Email</span>
            <input name="email" type="email" autoComplete="email" required />
          </label>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <button
            disabled={state === "pending"}
            className="btn btn-primary w-full"
          >
            Send reset link
          </button>
        </form>
      )}
    </Shell>
  );
}

export function ResetPasswordForm({ token }: { token: string | null }) {
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return;
    setError(null);
    setPending(true);
    const newPassword = String(
      new FormData(event.currentTarget).get("password"),
    );
    try {
      const result = await authClient.resetPassword({ newPassword, token });
      if (!result.error) return setDone(true);
      setError(
        result.error.message || "Something went wrong. Please try again.",
      );
    } catch {
      setError(
        "Could not reach the server. Check your connection and try again.",
      );
    }
    setPending(false);
  }

  return (
    <Shell title="Choose a new password">
      {done ? (
        <p role="status">
          Your password has been changed. You can sign in with it now.
        </p>
      ) : !token ? (
        <p role="alert">
          This link is invalid or has expired.{" "}
          <Link className="underline" href="/forgot-password">
            Request a new one
          </Link>
        </p>
      ) : (
        <form method="post" onSubmit={onSubmit} className="space-y-4">
          <label className="field">
            <span>New password</span>
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <button disabled={pending} className="btn btn-primary w-full">
            Save new password
          </button>
        </form>
      )}
    </Shell>
  );
}
