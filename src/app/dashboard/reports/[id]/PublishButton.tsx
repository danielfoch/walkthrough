"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { publishReport } from "./actions";
import { useReportEditing } from "./ReportEditingState";

export function PublishButton({ reportId, clientEmail }: { reportId: string; clientEmail: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const { reason } = useReportEditing();

  function publish() {
    if (reason) return;
    setError(null);
    start(async () => {
      try {
        const r = await publishReport(reportId);
        if (r.ok) router.refresh();
        else setError(r.error);
      } catch { setError("Couldn't publish. Check your connection and try again."); }
    });
  }

  return (
    <div>
      <button
        onClick={publish}
        disabled={pending || !!reason}
        className="rounded-lg bg-[var(--color-ink)] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-black disabled:opacity-60"
      >
        {pending ? "Publishing…" : "Publish to client"}
      </button>
      {reason && <p role="status" className="mt-2 text-[12.5px] text-[var(--color-ink-soft)]">{reason}</p>}
      <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--color-ink-faint)]">
        {clientEmail
          ? `This emails ${clientEmail} the link and password.`
          : "This makes the link live. You'll get the link and password to pass on."}
      </p>
      {error && <p className="mt-2 text-[13px] text-[var(--color-sev-safety)]">{error}</p>}
    </div>
  );
}
