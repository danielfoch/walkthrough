"use client";

import { useEffect, useState } from "react";
import { SECTIONS } from "@/lib/domain";
import { findingSections } from "@/lib/finding-order";
import type { Finding } from "@/lib/db/schema";

/** Desktop-only table of contents that tracks the section in view. */
export function SectionNav({ findings }: { findings: Finding[] }) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const present = findingSections(findings).map((group) => ({
    key: group.key,
    label: `${SECTIONS.find((s) => s.key === group.section)?.label ?? "Other"}${group.continued ? " (continued)" : ""}`,
    count: group.items.length,
  }));
  const anchors = present.map((s) => s.key).join(",");

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActiveId(visible.target.id.replace("section-", ""));
      },
      { rootMargin: "-96px 0px -70% 0px", threshold: 0 },
    );

    for (const s of present) {
      const el = document.getElementById(`section-${s.key}`);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [anchors]); // eslint-disable-line react-hooks/exhaustive-deps

  if (present.length < 2) return null;

  return (
    <nav className="no-print sticky top-28 hidden max-h-[calc(100vh-9rem)] overflow-y-auto lg:block" aria-label="Report sections">
      <p className="mb-3 text-[11px] font-semibold tracking-[0.1em] text-[var(--color-ink-faint)] uppercase">
        Contents
      </p>
      <ul className="space-y-0.5 border-l border-[var(--color-rule)]">
        {present.map((s) => {
          const on = activeId === s.key;
          return (
            <li key={s.key}>
              <a
                href={`#section-${s.key}`}
                aria-current={on ? "true" : undefined}
                className={`-ml-px flex items-baseline justify-between gap-2 border-l-2 py-1.5 pl-3 text-[13px] transition ${
                  on
                    ? "border-[var(--color-ink)] font-medium text-[var(--color-ink)]"
                    : "border-transparent text-[var(--color-ink-soft)] hover:border-[var(--color-rule)] hover:text-[var(--color-ink)]"
                }`}
              >
                <span className="min-w-0">{s.label}</span>
                <span className="shrink-0 text-[11px] text-[var(--color-ink-faint)] tabular-nums">{s.count}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
