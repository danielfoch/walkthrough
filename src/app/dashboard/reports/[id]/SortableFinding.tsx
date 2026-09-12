"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Finding, MediaItem } from "@/lib/db/schema";

export function SortableFinding({ finding, enabled, position, children, marker }: {
  finding: Finding; enabled: boolean; position: number; children: React.ReactNode; marker: "before" | "after" | null;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: finding.id, disabled: !enabled });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}
      {...(enabled ? attributes : {})} {...(enabled ? listeners : {})}
      aria-label={enabled ? `Move finding ${position + 1}: ${finding.title}` : undefined}
      aria-describedby={enabled ? "reorder-instructions" : undefined}
      className={`relative outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] rounded-xl ${enabled ? "cursor-grab touch-none select-none active:cursor-grabbing" : ""} ${isDragging ? "opacity-25" : ""}`}>
      {marker && <div aria-hidden className={`pointer-events-none absolute inset-x-0 z-10 h-0.5 rounded bg-[var(--color-accent)] ${marker === "before" ? "-top-2" : "-bottom-2"}`} />}
      {children}
    </div>
  );
}

export function FindingDragPreview({ finding, media }: { finding: Finding; media: MediaItem[] }) {
  const photo = media.find(m => m.url);
  return (
    <div className="cursor-grabbing rounded-xl border border-[var(--color-accent)] bg-[var(--color-paper)] p-5 shadow-xl">
      <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-ink-faint)]">Moving finding</p>
      <div className="grid grid-cols-[112px_minmax(0,1fr)] gap-4">
        <div>{photo && <img src={photo.posterUrl ?? photo.url} alt="" className="aspect-[4/3] w-full rounded-md object-cover" />}</div>
        <div><p className="text-[15.5px] font-semibold">{finding.title}</p><p className="mt-2 text-[14px] leading-relaxed text-[var(--color-ink-soft)]">{finding.whatWeFound}</p></div>
      </div>
    </div>
  );
}
