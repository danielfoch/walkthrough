"use client";

import { useState } from "react";

export function PayButton({ reportId }: { reportId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/reports/${reportId}/checkout`, { method: "POST" });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error ?? "Could not start checkout.");
      window.location.href = data.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        onClick={go}
        disabled={busy}
        className="rounded-lg bg-[var(--color-ink)] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-black disabled:opacity-60"
      >
        {busy ? "Opening checkout…" : "Pay and generate report"}
      </button>
      {error && <p className="mt-2 text-[13px] text-[var(--color-sev-safety)]">{error}</p>}
    </div>
  );
}
