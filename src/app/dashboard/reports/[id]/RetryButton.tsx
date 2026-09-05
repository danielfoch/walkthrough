"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function RetryButton({ reportId }: { reportId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function retry() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/reports/${reportId}/retry`, { method: "POST" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not retry.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        onClick={retry}
        disabled={busy}
        className="rounded-lg bg-[var(--color-ink)] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-black disabled:opacity-60"
      >
        {busy ? "Restarting…" : "Retry processing"}
      </button>
      <p className="mt-2 text-[12.5px] text-[var(--color-ink-faint)]">
        You won&apos;t be charged again — this picks up from the last completed step.
      </p>
      {error && <p className="mt-2 text-[13px] text-[var(--color-sev-safety)]">{error}</p>}
    </div>
  );
}
