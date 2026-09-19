import Link from "next/link";
import { hasAcceptedTerms, improvementEnabled } from "@/lib/legal";
import { ReportConsent } from "./ReportConsent";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, reports, findings, media } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatAddress, formatInspectionDate, SEVERITY_META, STATUS_COPY } from "@/lib/domain";
import { SEVERITIES, type Severity } from "@/lib/db/schema";
import { SEVERITY_DOT } from "@/components/report/SeverityChip";
import { StatusPoller } from "./StatusPoller";
import { ShareCard } from "./ShareCard";
import { PayButton } from "./PayButton";
import { RetryButton } from "./RetryButton";
import { PublishButton } from "./PublishButton";
import { ReportEditor } from "./ReportEditor";
import { ReportEditingState } from "./ReportEditingState";

export const dynamic = "force-dynamic";

const IN_FLIGHT = new Set(["queued", "transcribing", "analyzing", "capturing"]);

export default async function ReportDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const [report] = await db.select().from(reports).where(eq(reports.id, id));
  if (!report || !user || report.userId !== user.id) notFound();

  const imported = report.source === "harness";
  const copy = imported && report.status === "draft"
    ? { label: "Receiving your report", detail: "Your connected AI is preparing and uploading the inspection result. Continue in that workspace to finish.", pct: 0 }
    : STATUS_COPY[report.status] ?? { label: report.status, detail: "", pct: 0 };
  const inFlight = IN_FLIGHT.has(report.status);
  const editable = report.status === "review" || report.status === "ready";
  const beforeProcessing = !imported && ["draft", "uploaded", "awaiting_payment"].includes(report.status);
  const progress = beforeProcessing ? (report.videoUrl ? 100 : 0) : copy.pct;
  const progressLabel = beforeProcessing ? "Video upload" : "Report progress";

  const [findingRows, mediaRows] = editable
    ? await Promise.all([
        db.select().from(findings).where(eq(findings.reportId, report.id)).orderBy(asc(findings.orderIndex)),
        db.select().from(media).where(eq(media.reportId, report.id)).orderBy(asc(media.orderIndex)),
      ])
    : [[], []];

  const photoCount = mediaRows.filter((m) => m.url).length;
  const counts = Object.fromEntries(SEVERITIES.map((s) => [s, 0])) as Record<Severity, number>;
  for (const f of findingRows) counts[f.severity] = (counts[f.severity] ?? 0) + 1;

  return (
    <ReportEditingState>
      {inFlight && <StatusPoller />}

      <Link href="/dashboard" className="text-[12.5px] text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">
        ← All reports
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-balance">{formatAddress(report)}</h1>
          <p className="mt-1.5 text-[13px] text-[var(--color-ink-faint)]">
            {report.clientName ? `${report.clientName} · ` : ""}
            {formatInspectionDate(report.inspectionDate)}
          </p>
        </div>
        {editable && (
          <Link
            href={`/dashboard/reports/${report.id}/preview`}
            target="_blank"
            className="rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2 text-[13px] font-medium text-[var(--color-ink-soft)] transition hover:border-[var(--color-ink-faint)] hover:text-[var(--color-ink)]"
          >
            Preview as client ↗
          </Link>
        )}
      </div>

      {imported && <p className="mt-5 rounded-lg bg-[var(--color-paper)] px-4 py-3 text-sm text-[var(--color-ink-soft)]">Prepared in your connected AI workspace. Source video stays there. Any uploaded PDF is a snapshot of the submitted report; website edits do not regenerate it.</p>}

      {/* Not yet generated */}
      {!editable && (
        <div className="mt-8 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-6">
          <div className="flex items-baseline justify-between gap-4">
            <p className="text-[15px] font-medium">{copy.label}</p>
            {inFlight && (
              <span className="flex items-center gap-1.5 text-[12px] text-[var(--color-ink-faint)]">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--color-accent)]" aria-hidden />
                Working
              </span>
            )}
          </div>
          <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--color-ink-soft)]">
            {report.statusMessage || copy.detail}
          </p>

          {report.status !== "failed" && (
            <div className="mt-4">
              <div className="mb-1.5 flex justify-between text-[12.5px] text-[var(--color-ink-soft)]">
                <span>{progressLabel}</span>
                {beforeProcessing && <span>{report.videoUrl ? "Complete · 100%" : "Not started"}</span>}
              </div>
              <div role="progressbar" aria-label={progressLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}
                className="h-1.5 overflow-hidden rounded-full bg-[var(--color-rule)]">
                <div
                  className="h-full rounded-full bg-[var(--color-ink)] transition-[width] duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {report.error && (
            <p className="mt-4 rounded-lg bg-[var(--color-sev-safety-bg)] px-3.5 py-3 text-[13px] leading-relaxed text-[var(--color-sev-safety)]">
              {report.error}
            </p>
          )}

          {(report.status === "uploaded" || report.status === "awaiting_payment") && hasAcceptedTerms(report) && (
            <div className="mt-5">
              <PayButton reportId={report.id} />
            </div>
          )}
          {report.status === "failed" && report.paidAt && (
            <div className="mt-5">
              <RetryButton reportId={report.id} />
            </div>
          )}
          {inFlight && (
            <p className="mt-4 text-[12.5px] leading-relaxed text-[var(--color-ink-faint)]">
              This usually takes a few minutes depending on how long the walkthrough is. You can close
              this page — we&apos;ll email you when it&apos;s ready to review.
            </p>
          )}
        </div>
      )}

      {/* Generated, awaiting the inspector's approval */}
      {report.status === "review" && (
        <div className="mt-8 rounded-xl border border-[var(--color-sev-major-line)] bg-[var(--color-sev-major-bg)] p-6">
          <p className="text-[15px] font-medium">{copy.label}</p>
          <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-[var(--color-ink-soft)]">
            {copy.detail} Your client can&apos;t see anything until you publish.
          </p>
          <div className="mt-5">
            <PublishButton reportId={report.id} clientEmail={report.clientEmail} />
          </div>
        </div>
      )}

      {/* Published */}
      {report.status === "ready" && (
        <ShareCard slug={report.slug} password={report.passwordHint} clientEmail={report.clientEmail} />
      )}

      {editable && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <Stat label="Findings" value={findingRows.length} />
            <Stat label="Photos captured" value={photoCount} />
            <Stat
              label="Need attention"
              value={counts.safety + counts.major}
              tone={counts.safety + counts.major > 0 ? "warn" : undefined}
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[12.5px] text-[var(--color-ink-soft)]">
            {SEVERITIES.filter((s) => counts[s] > 0).map((s) => (
              <span key={s} className="flex items-center gap-1.5">
                <span className={`h-1.5 w-1.5 rounded-full ${SEVERITY_DOT[s]}`} aria-hidden />
                {SEVERITY_META[s].label}
                <span className="font-medium tabular-nums">{counts[s]}</span>
              </span>
            ))}
          </div>

          <ReportEditor reportId={report.id} analysis={report.analysis} findings={findingRows} media={mediaRows} />
        </>
      )}
      <ReportConsent reportId={report.id} accepted={hasAcceptedTerms(report)} enabled={improvementEnabled(report.modelImprovementConsent)} needsAcceptance={!report.paidAt && beforeProcessing} />
    </ReportEditingState>
  );
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: "warn" }) {
  return (
    <div className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5">
      <p className="text-[12px] text-[var(--color-ink-faint)]">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${tone === "warn" ? "text-[var(--color-sev-major)]" : ""}`}>
        {value}
      </p>
    </div>
  );
}
