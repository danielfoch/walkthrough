"use client";

import { SeverityChip } from "./SeverityChip";
import { COST_BAND_LABEL, formatTimecode } from "@/lib/domain";
import type { Finding, MediaItem } from "@/lib/db/schema";

const RAIL: Record<string, string> = {
  safety: "before:bg-[var(--color-sev-safety)]",
  major: "before:bg-[var(--color-sev-major)]",
  minor: "before:bg-[var(--color-sev-minor)]",
  maintenance: "before:bg-[var(--color-sev-maintenance)]",
  note: "before:bg-[var(--color-sev-note)]",
};

export function FindingCard({
  finding,
  media,
  index,
  onOpenPhoto,
}: {
  finding: Finding;
  media: MediaItem[];
  index: number;
  onOpenPhoto: (mediaId: string) => void;
}) {
  const photos = media.filter((m) => m.url);
  const hero = photos[0];

  return (
    <article
      id={`finding-${finding.id}`}
      className={`finding-card relative overflow-hidden rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] shadow-[0_1px_2px_rgba(28,25,23,.04)] before:absolute before:inset-y-0 before:left-0 before:z-10 before:w-1 before:content-[''] ${
        RAIL[finding.severity] ?? RAIL.note
      }`}
    >
      <div className="grid gap-0 sm:grid-cols-[minmax(0,260px)_minmax(0,1fr)]">
        {/* Photograph */}
        {hero ? (
          <div className="space-y-1 bg-[var(--color-rule-soft)]">
          {photos.map((photo, photoIndex) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => onOpenPhoto(photo.id)}
            className={`group relative block aspect-[4/3] w-full overflow-hidden bg-[var(--color-rule-soft)] ${photos.length === 1 ? "sm:aspect-auto sm:h-full" : ""}`}
            aria-label={`Enlarge photo ${photoIndex + 1} of ${photos.length} for ${finding.title}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photo.posterUrl ?? photo.url}
              alt={photo.caption ?? finding.title}
              loading={index < 3 ? "eager" : "lazy"}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
            />
            <span className="no-print absolute right-2 bottom-2 flex items-center gap-1 rounded-md bg-black/55 px-1.5 py-1 text-[10px] font-medium text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
              </svg>
              Enlarge
            </span>
          </button>
          ))}
          </div>
        ) : (
          <div className="flex aspect-[4/3] w-full items-center justify-center bg-[var(--color-rule-soft)] text-[var(--color-ink-faint)] sm:aspect-auto sm:h-full">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <path d="m21 15-5-5L5 21" />
            </svg>
          </div>
        )}

        {/* Body */}
        <div className="min-w-0 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityChip severity={finding.severity} size="sm" />
            {finding.costBand && (
              <span className="rounded-full bg-[var(--color-rule-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-ink-soft)]">
                {COST_BAND_LABEL[finding.costBand]}
              </span>
            )}
            {finding.timestampSec != null && (
              <span
                className="ml-auto font-mono text-[11px] text-[var(--color-ink-faint)] tabular-nums"
                title="Where this appears in the walkthrough recording"
              >
                {formatTimecode(finding.timestampSec)}
              </span>
            )}
          </div>

          <h3 className="mt-2.5 text-[17px] leading-snug font-semibold text-balance text-[var(--color-ink)]">
            {finding.title}
          </h3>

          {finding.location && (
            <p className="mt-1 text-[13px] text-[var(--color-ink-faint)]">{finding.location}</p>
          )}

          <p className="mt-3 text-[14.5px] leading-relaxed text-pretty text-[var(--color-ink-soft)]">
            {finding.whatWeFound}
          </p>

          {/* The explainer: the single most valuable block for a first-time buyer. */}
          <div className="mt-4 rounded-lg bg-[var(--color-canvas)] p-4 ring-1 ring-[var(--color-rule-soft)] ring-inset">
            <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-ink-faint)] uppercase">
              What this means for you
            </p>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-pretty text-[var(--color-ink)]">
              {finding.whatItMeans}
            </p>
          </div>

          <div className="mt-4 flex gap-2.5">
            <svg
              width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              className="mt-0.5 shrink-0 text-[var(--color-accent)]" aria-hidden
            >
              <path d="m9 11 3 3L22 4" />
              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
            </svg>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-ink-faint)] uppercase">
                Recommended next step
              </p>
              <p className="mt-1 text-[14.5px] leading-relaxed text-pretty text-[var(--color-ink)]">
                {finding.whatToDo}
              </p>
            </div>
          </div>

          {/* Jargon decoder. <details> keeps it keyboard-accessible and it is
              force-expanded by the print stylesheet. */}
          {finding.glossary?.length ? (
            <div className="mt-4 flex flex-wrap gap-1.5" data-print-expand>
              {finding.glossary.map((g) => (
                <details key={g.term} className="group">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-full border border-dashed border-[var(--color-rule)] px-2 py-0.5 text-[11px] text-[var(--color-ink-soft)] transition hover:border-[var(--color-ink-faint)] hover:text-[var(--color-ink)] [&::-webkit-details-marker]:hidden">
                    {g.term}
                    <span className="text-[var(--color-ink-faint)] group-open:hidden">?</span>
                  </summary>
                  <p className="mt-1.5 rounded-md bg-[var(--color-rule-soft)] px-2.5 py-2 text-[13px] leading-relaxed text-[var(--color-ink-soft)]">
                    <strong className="font-semibold text-[var(--color-ink)]">{g.term}:</strong> {g.plainEnglish}
                  </p>
                </details>
              ))}
            </div>
          ) : null}

          {finding.transcriptQuote && (
            <blockquote className="mt-4 border-l-2 border-[var(--color-rule)] pl-3 text-[13px] leading-relaxed text-[var(--color-ink-faint)] italic">
              “{finding.transcriptQuote}”
            </blockquote>
          )}
        </div>
      </div>
    </article>
  );
}
