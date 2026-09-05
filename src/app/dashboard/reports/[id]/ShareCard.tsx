"use client";

import { useState } from "react";

function Copy({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          /* clipboard blocked — the value is selectable on screen anyway */
        }
      }}
      className="shrink-0 rounded-md border border-[var(--color-rule)] px-2.5 py-1 text-[12px] font-medium text-[var(--color-ink-soft)] transition hover:border-[var(--color-ink-faint)] hover:text-[var(--color-ink)]"
      aria-label={`Copy ${label}`}
    >
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export function ShareCard({
  slug,
  password,
  clientEmail,
}: {
  slug: string;
  password: string | null;
  clientEmail: string | null;
}) {
  const [origin, setOrigin] = useState("");
  if (typeof window !== "undefined" && !origin) setOrigin(window.location.origin);
  const link = `${origin}/r/${slug}`;

  return (
    <div className="mt-8 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[15px] font-medium">Report published</p>
          <p className="mt-0.5 text-[13px] text-[var(--color-ink-soft)]">
            {clientEmail
              ? `Emailed to ${clientEmail} with the password.`
              : "Share the link and password with your client."}
          </p>
        </div>
        <a
          href={`/r/${slug}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-lg bg-[var(--color-ink)] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-black"
        >
          Preview report
        </a>
      </div>

      <div className="mt-5 space-y-3">
        <div>
          <p className="mb-1.5 text-[12px] text-[var(--color-ink-faint)]">Client link</p>
          <div className="flex items-center gap-2 rounded-lg bg-[var(--color-canvas)] px-3 py-2">
            <code className="min-w-0 flex-1 truncate font-mono text-[12.5px]">{link}</code>
            <Copy value={link} label="link" />
          </div>
        </div>

        {password && (
          <div>
            <p className="mb-1.5 text-[12px] text-[var(--color-ink-faint)]">Password</p>
            <div className="flex items-center gap-2 rounded-lg bg-[var(--color-canvas)] px-3 py-2">
              <code className="min-w-0 flex-1 truncate font-mono text-[12.5px]">{password}</code>
              <Copy value={password} label="password" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
