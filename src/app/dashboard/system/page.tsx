import { runChecks } from "@/lib/diagnostics";

export const metadata = { title: "System check" };
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Live pass/fail for every dependency. Signed-in inspectors only (dashboard layout gates it). */
export default async function SystemPage() {
  const checks = await runChecks();
  const failing = checks.filter((c) => !c.ok).length;

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">System check</h1>
      <p className="mt-2 max-w-lg text-[14.5px] leading-relaxed text-[var(--color-ink-soft)]">
        {failing === 0
          ? "Everything this app depends on is reachable and authenticated. Each check makes a real call; secrets are never shown."
          : `${failing} ${failing === 1 ? "check is" : "checks are"} failing. Fix those before generating a report.`}
      </p>

      <ul className="mt-7 divide-y divide-[var(--color-rule)] overflow-hidden rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)]">
        {checks.map((c) => (
          <li key={c.name} className="flex gap-3.5 px-5 py-4">
            <span
              className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${c.ok ? "bg-[var(--color-accent)]" : "bg-[var(--color-sev-safety)]"}`}
              aria-label={c.ok ? "pass" : "fail"}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[14.5px] font-medium">{c.name}</p>
              <p className={`mt-0.5 text-[13px] break-words ${c.ok ? "text-[var(--color-ink-soft)]" : "text-[var(--color-sev-safety)]"}`}>
                {c.detail}
              </p>
              {!c.ok && c.hint && (
                <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--color-ink-soft)]">{c.hint}</p>
              )}
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-4 text-[12.5px] text-[var(--color-ink-faint)]">Reload to run the checks again.</p>
    </>
  );
}
