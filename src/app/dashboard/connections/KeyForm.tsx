"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { createConnectionKey } from "./actions";
import { TERMS_VERSION } from "@/lib/legal";

export function KeyForm() {
  const [state, action, pending] = useActionState(createConnectionKey, {});
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [hiddenToken, setHiddenToken] = useState<string | null>(null);
  return <div>
    <form action={action} className="space-y-5">
      <div>
        <label htmlFor="connection-label" className="text-sm font-medium">Connection name</label>
        <input id="connection-label" name="label" maxLength={80} placeholder="My Claude workspace" required
          className="mt-2 block w-full rounded-lg border border-[var(--color-rule)] bg-white px-3 py-2.5 text-sm" />
      </div>
      <input name="termsVersion" type="hidden" value={TERMS_VERSION} />
      <label className="flex items-start gap-3 text-sm leading-relaxed text-[var(--color-ink-soft)]">
        <input type="checkbox" name="termsAccepted" required className="mt-1" />
        <span>I accept the <Link href="/terms" target="_blank" className="underline">Terms &amp; EULA</Link> and acknowledge the <Link href="/privacy" target="_blank" className="underline">Privacy Notice</Link> for reports submitted by this connection. I authorize it to upload inspection results and publish reports when I ask it to.</span>
      </label>
      <p className="text-xs leading-relaxed text-[var(--color-ink-faint)]">A connection can create, read and publish your AI-prepared reports. It expires after 90 days. Inspection-model improvement is off for imported reports; it can be enabled separately per report.</p>
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <button disabled={pending} className="rounded-lg bg-[var(--color-ink)] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50">{pending ? "Creating…" : "Create API key"}</button>
    </form>
    {state.token && hiddenToken !== state.token && <div className="mt-6 rounded-xl border border-[var(--color-accent)] bg-white p-5" role="status">
      <p className="text-sm font-semibold">Copy your key now</p>
      <p className="mt-1 text-sm text-[var(--color-ink-soft)]">Save it in your agent’s secret settings. You can’t retrieve it after leaving this page.</p>
      <code className="mt-3 block break-all rounded bg-[var(--color-canvas)] p-3 text-xs">{state.token}</code>
      <div className="mt-3 flex gap-4 text-sm">
        <button type="button" className="underline" onClick={async () => { try { await navigator.clipboard.writeText(state.token!); setCopied(true); setCopyError(false); } catch { setCopyError(true); } }}>{copied ? "Copied" : "Copy key"}</button>
        <button type="button" className="underline" onClick={() => setHiddenToken(state.token!)}>Hide key</button>
      </div>
      {copyError && <p className="mt-2 text-xs">Select and copy the key above. Clipboard access isn’t available here.</p>}
    </div>}
  </div>;
}
