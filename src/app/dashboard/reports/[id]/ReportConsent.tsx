"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ConsentFields } from "@/components/legal/ConsentFields";
import { consentFormPayload } from "@/lib/legal";

export function ReportConsent({ reportId, accepted, enabled, needsAcceptance }: {
  reportId: string; accepted: boolean; enabled: boolean; needsAcceptance: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(method: "POST" | "DELETE", body?: unknown) {
    setBusy(true); setError(null); setMessage(null);
    try {
      const response = await fetch(`/api/reports/${reportId}/consent`, {
        method,
        ...(body ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}),
      });
      if (!response.ok) throw new Error((await response.json()).error ?? "Could not save consent. Try again.");
      setMessage(method === "DELETE" ? "Model-improvement permission withdrawn for this report." : "Your terms acceptance and choice are saved.");
      router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save consent. Try again."); }
    finally { setBusy(false); }
  }

  return (
    <section aria-labelledby="report-consent-heading" className="mt-8 max-w-2xl border-t border-[var(--color-rule)] pt-6">
      <h2 id="report-consent-heading" className="text-[15px] font-medium">Terms &amp; data choices</h2>
      {!accepted && needsAcceptance ? (
        <form className="mt-3 space-y-3" onSubmit={event => {
          event.preventDefault();
          void save("POST", consentFormPayload(new FormData(event.currentTarget)));
        }}>
          <p className="text-[13px] text-[var(--color-ink-soft)]">Accept the terms before uploading or continuing to payment.</p>
          <fieldset disabled={busy}><ConsentFields /></fieldset>
          <button disabled={busy} className="rounded-lg bg-[var(--color-ink)] px-4 py-2 text-[13px] font-medium text-white disabled:opacity-60">{busy ? "Saving…" : "Save consent"}</button>
        </form>
      ) : (
        <div className="mt-2 space-y-2 text-[13px] leading-relaxed text-[var(--color-ink-soft)]">
          <p>Model improvement for this report: <strong className="font-medium">{enabled ? "On — anonymized inspection information only" : "Off"}</strong>.</p>
          <p><Link href="/terms#model-improvement" className="underline">Review the model-improvement terms</Link> or <Link href="/privacy" className="underline">Privacy Notice</Link>.</p>
          {enabled && <button type="button" disabled={busy} onClick={() => void save("DELETE")} className="rounded-lg border border-[var(--color-rule)] bg-white px-3.5 py-2 font-medium text-[var(--color-ink)] disabled:opacity-60">{busy ? "Saving…" : "Withdraw model-improvement permission"}</button>}
        </div>
      )}
      {message && <p role="status" className="mt-3 text-[13px] text-[var(--color-accent)]">{message}</p>}
      {error && <p role="alert" className="mt-3 text-[13px] text-[var(--color-sev-safety)]">{error}</p>}
    </section>
  );
}
