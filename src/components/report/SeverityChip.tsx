import { SEVERITY_META } from "@/lib/domain";
import type { Severity } from "@/lib/db/schema";

const STYLES: Record<Severity, string> = {
  safety: "bg-[var(--color-sev-safety-bg)] text-[var(--color-sev-safety)] ring-[var(--color-sev-safety-line)]",
  major: "bg-[var(--color-sev-major-bg)] text-[var(--color-sev-major)] ring-[var(--color-sev-major-line)]",
  minor: "bg-[var(--color-sev-minor-bg)] text-[var(--color-sev-minor)] ring-[var(--color-sev-minor-line)]",
  maintenance:
    "bg-[var(--color-sev-maintenance-bg)] text-[var(--color-sev-maintenance)] ring-[var(--color-sev-maintenance-line)]",
  note: "bg-[var(--color-sev-note-bg)] text-[var(--color-sev-note)] ring-[var(--color-sev-note-line)]",
};

export const SEVERITY_DOT: Record<Severity, string> = {
  safety: "bg-[var(--color-sev-safety)]",
  major: "bg-[var(--color-sev-major)]",
  minor: "bg-[var(--color-sev-minor)]",
  maintenance: "bg-[var(--color-sev-maintenance)]",
  note: "bg-[var(--color-sev-note)]",
};

export function SeverityChip({ severity, size = "md" }: { severity: Severity; size?: "sm" | "md" }) {
  const meta = SEVERITY_META[severity];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset ${STYLES[severity]} ${
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${SEVERITY_DOT[severity]}`} aria-hidden />
      {meta.label}
    </span>
  );
}
