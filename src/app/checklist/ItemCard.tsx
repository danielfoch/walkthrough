import { SeverityChip } from "@/components/report/SeverityChip";
import type { ChecklistItem } from "@/lib/checklist";

export function ItemCard({ item, compact = false }: { item: ChecklistItem; compact?: boolean }) {
  return (
    <article
      id={compact ? undefined : `item-${item.id}`}
      className="finding-card rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h4 className="text-[15px] font-semibold">{item.title}</h4>
        {item.severity && <SeverityChip severity={item.severity} size="sm" />}
        {item.conditional && (
          <span className="rounded-full bg-[var(--color-rule-soft)] px-2 py-0.5 text-[11px] text-[var(--color-ink-soft)]">{item.conditional}</span>
        )}
        <span className="ml-auto font-mono text-[10.5px] text-[var(--color-ink-faint)]">{item.id}</span>
      </div>

      <p className="mt-2 text-[14px] leading-relaxed text-[var(--color-ink-soft)]">{item.check}</p>

      <p className="mt-3 rounded-lg bg-[var(--color-canvas)] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[var(--color-ink)] ring-1 ring-[var(--color-rule-soft)] ring-inset">
        <span className="mr-1.5 text-[10.5px] font-semibold tracking-[0.08em] text-[var(--color-ink-faint)] uppercase">Say</span>
        &ldquo;{item.say}&rdquo;
      </p>

      {!compact && item.defects.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {item.defects.map((d) => (
            <li key={d} className="rounded-md border border-[var(--color-rule)] px-2 py-0.5 text-[12px] text-[var(--color-ink-soft)]">{d}</li>
          ))}
        </ul>
      )}

      {(item.tools?.length || item.caution) && (
        <div className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-1 text-[12.5px]">
          {item.tools?.length ? (
            <p className="text-[var(--color-ink-faint)]">
              <span className="font-medium text-[var(--color-ink-soft)]">Tools:</span> {item.tools.join(", ")}
            </p>
          ) : null}
          {item.caution && (
            <p className="text-[var(--color-sev-safety)]">
              <span className="font-medium">Caution:</span> {item.caution}
            </p>
          )}
        </div>
      )}
    </article>
  );
}
