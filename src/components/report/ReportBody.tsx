"use client";

import { useMemo, useState } from "react";
import { FindingCard } from "./FindingCard";
import { Lightbox, type LightboxImage } from "./Lightbox";
import { SEVERITY_DOT } from "./SeverityChip";
import { SECTIONS, SEVERITY_META } from "@/lib/domain";
import { findingSections } from "@/lib/finding-order";
import { SEVERITIES, type Finding, type MediaItem, type Severity } from "@/lib/db/schema";

export function ReportBody({
  findings,
  media,
}: {
  findings: Finding[];
  media: MediaItem[];
}) {
  const [active, setActive] = useState<Set<Severity>>(new Set());
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const mediaByFinding = useMemo(() => {
    const map = new Map<string, MediaItem[]>();
    for (const m of media) {
      if (!m.findingId) continue;
      const list = map.get(m.findingId) ?? [];
      list.push(m);
      map.set(m.findingId, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.orderIndex - b.orderIndex);
    return map;
  }, [media]);

  const counts = useMemo(() => {
    const c = Object.fromEntries(SEVERITIES.map((s) => [s, 0])) as Record<Severity, number>;
    for (const f of findings) c[f.severity] = (c[f.severity] ?? 0) + 1;
    return c;
  }, [findings]);

  const openPhoto = (mediaId: string) => {
    const i = lightboxImages.findIndex((img) => img.id === mediaId);
    setLightboxIndex(i >= 0 ? i : 0);
  };

  const toggle = (s: Severity) =>
    setActive((prev) => {
      const next = new Set(prev);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });

  const grouped = useMemo(() => {
    return findingSections(findings).map((group) => ({
      ...group,
      items: active.size === 0 ? group.items : group.items.filter((f) => active.has(f.severity)),
      label: SECTIONS.find((section) => section.key === group.section)?.label ?? "Other",
      blurb: SECTIONS.find((section) => section.key === group.section)?.blurb,
    })).filter((group) => group.items.length > 0);
  }, [findings, active]);

  // Built from the grouped order, not the raw finding order, so paging through
  // the lightbox follows the same sequence the reader sees on the page.
  const lightboxImages = useMemo<(LightboxImage & { id: string })[]>(() => {
    const out: (LightboxImage & { id: string })[] = [];
    for (const section of grouped) {
      for (const f of section.items) {
        for (const m of mediaByFinding.get(f.id) ?? []) {
          if (m.url) out.push({ id: m.id, url: m.url, caption: m.caption, title: f.title });
        }
      }
    }
    return out;
  }, [grouped, mediaByFinding]);

  const presentSeverities = SEVERITIES.filter((s) => counts[s] > 0);

  return (
    <>
      {/* Filter rail */}
      <div className="no-print sticky top-[57px] z-20 -mx-4 mb-8 border-y border-[var(--color-rule)] bg-[var(--color-canvas)]/92 px-4 py-2.5 backdrop-blur-sm sm:mx-0 sm:rounded-xl sm:border sm:px-3">
        <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            onClick={() => setActive(new Set())}
            aria-pressed={active.size === 0}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              active.size === 0
                ? "bg-[var(--color-ink)] text-white"
                : "text-[var(--color-ink-soft)] hover:bg-[var(--color-rule-soft)]"
            }`}
          >
            All {findings.length}
          </button>
          <span className="h-4 w-px shrink-0 bg-[var(--color-rule)]" aria-hidden />
          {presentSeverities.map((s) => {
            const on = active.has(s);
            return (
              <button
                key={s}
                onClick={() => toggle(s)}
                aria-pressed={on}
                title={SEVERITY_META[s].blurb}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  on
                    ? "bg-[var(--color-ink)] text-white"
                    : "text-[var(--color-ink-soft)] hover:bg-[var(--color-rule-soft)]"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${SEVERITY_DOT[s]}`} aria-hidden />
                {SEVERITY_META[s].short}
                <span className={on ? "text-white/60" : "text-[var(--color-ink-faint)]"}>{counts[s]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sections */}
      {grouped.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--color-rule)] p-10 text-center text-sm text-[var(--color-ink-faint)]">
          No findings match this filter.
        </p>
      ) : (
        <div className="space-y-12">
          {grouped.map((section) => (
            <section key={section.key} id={`section-${section.key}`} className="section-block scroll-mt-32">
              <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-[var(--color-rule)] pb-2.5">
                <div>
                  <h2 className="text-[15px] font-semibold tracking-tight text-[var(--color-ink)]">
                    {section.label}{section.continued ? " (continued)" : ""}
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-[var(--color-ink-faint)]">{section.blurb}</p>
                </div>
                <span className="shrink-0 text-xs text-[var(--color-ink-faint)] tabular-nums">
                  {section.items.length}
                </span>
              </div>

              <div className="space-y-4">
                {section.items.map((f, i) => (
                  <FindingCard
                    key={f.id}
                    finding={f}
                    media={mediaByFinding.get(f.id) ?? []}
                    index={section.offset + i}
                    onOpenPhoto={openPhoto}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <Lightbox images={lightboxImages} openIndex={lightboxIndex} onClose={() => setLightboxIndex(null)} />
    </>
  );
}
