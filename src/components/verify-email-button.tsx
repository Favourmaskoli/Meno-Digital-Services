"use client";

import { useState } from "react";
import { authClient } from "@/modules/auth/client";

export function VerifyEmailButton({ email }: { email: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function send() {
    setPending(true);
    setMessage(null);
    try {
      const { error } = await authClient.sendVerificationEmail({
        email,
        callbackURL: "/dashboard",
      });
      setMessage(
        error
          ? error.message || "We couldn't send it. Try again shortly."
          : "Sent. Check your inbox.",
      );
    } catch {
      setMessage("Could not reach the server. Try again.");
    }
    setPending(false);
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={send}
        disabled={pending}
        className="btn btn-primary"
      >
        Send verification email
      </button>
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
    </div>
  );
}
