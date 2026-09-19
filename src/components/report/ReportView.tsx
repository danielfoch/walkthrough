import { SEVERITIES, type Severity, type Report, type Finding, type MediaItem, type User } from "@/lib/db/schema";
import { formatAddress, formatInspectionDate, SEVERITY_META, severityRank } from "@/lib/domain";
import { ReportBody } from "./ReportBody";
import { SectionNav } from "./SectionNav";
import { SEVERITY_DOT } from "./SeverityChip";
import { PrintButton } from "./PrintButton";

export type ReportViewProps = {
  report: Report;
  inspector: Pick<User, "name" | "email" | "companyName" | "phone" | "licenseNumber"> | null;
  findingRows: Finding[];
  mediaRows: MediaItem[];
  renderedPdfUrl?: string | null;
};

/**
 * The whole client-facing document. Kept free of data access so the design can
 * be exercised from fixtures as well as from a real report.
 */
export function ReportView({ report, inspector, findingRows, mediaRows, renderedPdfUrl }: ReportViewProps) {
  const address = formatAddress(report);
  const counts = Object.fromEntries(SEVERITIES.map((s) => [s, 0])) as Record<Severity, number>;
  for (const f of findingRows) counts[f.severity] = (counts[f.severity] ?? 0) + 1;

  const analysis = report.analysis;
  const inspectorName = inspector?.companyName || inspector?.name || "Your inspector";
  const actionable = SEVERITIES.filter((s) => s === "safety" || s === "major").reduce(
    (n, s) => n + counts[s],
    0,
  );

  const priorityFindings = [...findingRows]
    .filter((f) => f.severity === "safety" || f.severity === "major")
    .sort((a, b) => severityRank(a.severity) - severityRank(b.severity) || a.orderIndex - b.orderIndex)
    .slice(0, 4);

  return (
    <div className="min-h-dvh">
      {/* Top bar */}
      <header className="no-print sticky top-0 z-30 border-b border-[var(--color-rule)] bg-[var(--color-canvas)]/88 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-[var(--color-ink)]">{address}</p>
            <p className="truncate text-[11.5px] text-[var(--color-ink-faint)]">
              Inspected {formatInspectionDate(report.inspectionDate)} · {inspectorName}
            </p>
          </div>
          {renderedPdfUrl && <a href={renderedPdfUrl} className="rounded-lg border border-[var(--color-rule)] px-3 py-2 text-xs font-medium">Download prepared PDF</a>}
          <PrintButton />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        {/* Cover */}
        <section className="pt-10 pb-2 sm:pt-14">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--color-ink-faint)] uppercase">
            Home inspection report
          </p>
          <h1 className="mt-3 max-w-3xl text-[28px] leading-[1.15] font-semibold tracking-tight text-balance sm:text-[38px]">
            {address}
          </h1>

          <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3 text-[13px]">
            <div>
              <dt className="text-[var(--color-ink-faint)]">Inspected</dt>
              <dd className="mt-0.5 font-medium">{formatInspectionDate(report.inspectionDate)}</dd>
            </div>
            <div>
              <dt className="text-[var(--color-ink-faint)]">Inspector</dt>
              <dd className="mt-0.5 font-medium">{inspectorName}</dd>
            </div>
            {report.clientName && (
              <div>
                <dt className="text-[var(--color-ink-faint)]">Prepared for</dt>
                <dd className="mt-0.5 font-medium">{report.clientName}</dd>
              </div>
            )}
            <div>
              <dt className="text-[var(--color-ink-faint)]">Findings</dt>
              <dd className="mt-0.5 font-medium tabular-nums">{findingRows.length}</dd>
            </div>
          </dl>
        </section>

        {report.coverImageUrl && (
          <div className="mt-8 overflow-hidden rounded-2xl border border-[var(--color-rule)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={report.coverImageUrl}
              alt=""
              className="aspect-[21/9] w-full object-cover"
            />
          </div>
        )}

        {/* Summary */}
        {analysis && (
          <section className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <div>
              <h2 className="text-xl leading-snug font-semibold text-balance sm:text-2xl">
                {analysis.headline}
              </h2>
              <p className="mt-4 text-[15.5px] leading-[1.75] text-pretty text-[var(--color-ink-soft)]">
                {analysis.overview}
              </p>
              <p className="mt-3.5 text-[15.5px] leading-[1.75] text-pretty text-[var(--color-ink-soft)]">
                {analysis.conditionSummary}
              </p>

              {analysis.positives?.length > 0 && (
                <div className="mt-6 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5">
                  <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-ink-faint)] uppercase">
                    In good shape
                  </p>
                  <ul className="mt-2.5 space-y-1.5">
                    {analysis.positives.map((p, i) => (
                      <li key={i} className="flex gap-2.5 text-[14.5px] leading-relaxed text-[var(--color-ink-soft)]">
                        <svg
                          width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
                          className="mt-1 shrink-0 text-[var(--color-accent)]" aria-hidden
                        >
                          <path d="M20 6 9 17l-5-5" />
                        </svg>
                        <span className="text-pretty">{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* At a glance */}
            <aside className="lg:pt-1">
              <div className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5">
                <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-ink-faint)] uppercase">
                  At a glance
                </p>
                <p className="mt-3 text-[15px] leading-snug">
                  <span className="text-3xl font-semibold tabular-nums">{actionable}</span>
                  <span className="ml-2 text-[var(--color-ink-soft)]">
                    {actionable === 1 ? "item needs" : "items need"} attention
                  </span>
                </p>

                <ul className="mt-5 space-y-2.5">
                  {SEVERITIES.filter((s) => counts[s] > 0).map((s) => (
                    <li key={s} className="flex items-baseline gap-2.5 text-[13.5px]">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${SEVERITY_DOT[s]}`} aria-hidden />
                      <span className="flex-1 text-[var(--color-ink-soft)]">{SEVERITY_META[s].label}</span>
                      <span className="font-medium tabular-nums">{counts[s]}</span>
                    </li>
                  ))}
                </ul>

                <p className="mt-5 border-t border-[var(--color-rule-soft)] pt-4 text-[12.5px] leading-relaxed text-[var(--color-ink-faint)]">
                  Findings include the available evidence, a plain-English explanation of what it means, and a recommended next step.
                </p>
              </div>

              {priorityFindings.length > 0 && (
                <div className="mt-4 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5">
                  <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-ink-faint)] uppercase">
                    Start here
                  </p>
                  <ol className="mt-3 space-y-2.5">
                    {priorityFindings.map((f) => (
                      <li key={f.id}>
                        <a
                          href={`#finding-${f.id}`}
                          className="group flex items-start gap-2.5 text-[13.5px] leading-snug"
                        >
                          <span
                            className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${SEVERITY_DOT[f.severity]}`}
                            aria-hidden
                          />
                          <span className="text-[var(--color-ink-soft)] underline-offset-2 group-hover:text-[var(--color-ink)] group-hover:underline">
                            {f.title}
                          </span>
                        </a>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </aside>
          </section>
        )}

        {/* Top priorities */}
        {analysis?.topPriorities?.length ? (
          <section className="mt-10 rounded-2xl bg-[var(--color-ink)] p-6 text-white sm:p-8">
            <h2 className="text-[11px] font-semibold tracking-[0.12em] text-white/50 uppercase">
              What to deal with first
            </h2>
            <ol className="mt-4 space-y-3">
              {analysis.topPriorities.map((p, i) => (
                <li key={i} className="flex gap-3.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/12 text-[11px] font-semibold tabular-nums">
                    {i + 1}
                  </span>
                  <span className="text-[15px] leading-relaxed text-pretty text-white/90">{p}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {/* Findings */}
        <div className="mt-12 grid gap-10 lg:grid-cols-[180px_minmax(0,1fr)]">
          <SectionNav findings={findingRows} />
          <div className="min-w-0">
            <ReportBody findings={findingRows} media={mediaRows} />
          </div>
        </div>

        {/* Scope + disclaimer */}
        <footer className="mt-16 border-t border-[var(--color-rule)] pt-8">
          {analysis?.scopeNotes && (
            <div className="mb-6">
              <h2 className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-ink-faint)] uppercase">
                What wasn&apos;t inspected
              </h2>
              <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-pretty text-[var(--color-ink-soft)]">
                {analysis.scopeNotes}
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-[12.5px] leading-relaxed text-[var(--color-ink-faint)]">
                This report reflects the conditions visible and accessible at the time of inspection. It is not a
                warranty or a guarantee against future problems, and it does not cover concealed or inaccessible
                areas. {report.source === "harness" ? "The connected AI workspace prepared this report and its evidence. Walkthrough stores and displays the submitted result. Review the findings against the original recording." : "Photographs are stills taken from the inspection walkthrough recording and have been adjusted for brightness and clarity only."}
              </p>
            </div>
            <div className="text-[12.5px] text-[var(--color-ink-faint)]">
              <p className="font-medium text-[var(--color-ink-soft)]">{inspectorName}</p>
              {inspector?.licenseNumber && <p>Licence {inspector.licenseNumber}</p>}
              {inspector?.phone && <p>{inspector.phone}</p>}
              {inspector?.email && <p>{inspector.email}</p>}
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
