"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { unlockReport, type UnlockState } from "./actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-3 w-full rounded-lg bg-[var(--color-ink)] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-black disabled:opacity-60"
    >
      {pending ? "Checking…" : "Open report"}
    </button>
  );
}

export function PasswordGate({ slug, address }: { slug: string; address: string }) {
  const [state, action] = useActionState<UnlockState, FormData>(unlockReport, {});

  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-16">
      <div className="w-full max-w-sm">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--color-ink-faint)] uppercase">
          Inspection report
        </p>
        <h1 className="mt-2 text-2xl leading-snug font-semibold text-balance">{address}</h1>
        <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-ink-soft)]">
          This report is private. Enter the password from the email your inspector sent you.
        </p>

        <form action={action} className="mt-7">
          <input type="hidden" name="slug" value={slug} />
          <label htmlFor="password" className="sr-only">
            Report password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            autoFocus
            required
            placeholder="cedar-harbor-42"
            aria-invalid={state.error ? true : undefined}
            aria-describedby={state.error ? "password-error" : undefined}
            className="w-full rounded-lg border border-[var(--color-rule)] bg-white px-3.5 py-2.5 font-mono text-sm outline-none placeholder:font-sans placeholder:text-[var(--color-ink-faint)] focus:border-[var(--color-ink)] focus:ring-2 focus:ring-[var(--color-ink)]/10"
          />
          {state.error && (
            <p id="password-error" role="alert" className="mt-2 text-[13px] text-[var(--color-sev-safety)]">
              {state.error}
            </p>
          )}
          <SubmitButton />
        </form>

        <p className="mt-6 text-[12.5px] leading-relaxed text-[var(--color-ink-faint)]">
          Lost the password? Reply to the email from your inspector and they can resend it.
        </p>
      </div>
    </main>
  );
}
