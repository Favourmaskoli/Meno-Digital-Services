"use client";

import { useActionState, useState, useTransition } from "react";
import type { ActionState } from "@/modules/courses/actions";

/** A form bound to a server action, showing its error or success message. */
export function ActionForm({
  action,
  submit,
  className,
  children,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  submit: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form
      action={formAction}
      onReset={(e) => {
        // React resets forms after an action. Keep what was typed if there was an error.
        if (state.error) e.preventDefault();
      }}
      className={className ?? "space-y-3"}
    >
      {children}
      <div className="flex items-center gap-3">
        <button disabled={pending} className="btn btn-primary">
          {pending ? "Saving..." : submit}
        </button>
        {state.error && (
          <p role="alert" className="text-sm font-medium text-red-700">
            {state.error}
          </p>
        )}
        {state.message && !pending && (
          <p role="status" className="text-sm font-medium text-emerald-800">
            {state.message}
          </p>
        )}
      </div>
    </form>
  );
}

/** A single button that runs a server action, with an optional confirmation. */
export function ActionButton({
  action,
  confirm,
  label,
  className = "btn btn-outline",
  children,
}: {
  action: () => Promise<ActionState>;
  confirm?: string;
  label?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        aria-label={label}
        disabled={pending}
        className={className}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          setError(null);
          start(async () => setError((await action()).error ?? null));
        }}
      >
        {children}
      </button>
      {error && (
        <span role="alert" className="text-sm text-red-700">
          {error}
        </span>
      )}
    </span>
  );
}
