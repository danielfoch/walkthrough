import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { db, reports, findings, media, users, harnessInspections } from "@/lib/db";
import { hasAccess } from "@/lib/report-access";
import { formatAddress } from "@/lib/domain";
import { PasswordGate } from "./PasswordGate";
import { ReportView } from "@/components/report/ReportView";

export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";

export default async function ReportPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const [report] = await db.select().from(reports).where(eq(reports.slug, slug));
  if (!report) notFound();

  // Anything not yet published gives the same neutral answer regardless of
  // where it actually is in the pipeline.
  if (report.status !== "ready") {
    return (
      <main className="flex min-h-dvh items-center justify-center px-5 text-center">
        <div className="max-w-sm">
          <h1 className="text-lg font-semibold">This report isn&apos;t ready yet</h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-soft)]">
            Your inspector is still finishing it. You&apos;ll get an email the moment it&apos;s published.
          </p>
        </div>
      </main>
    );
  }

  if (!(await hasAccess(slug))) {
    return <PasswordGate slug={slug} address={formatAddress(report)} />;
  }

  const [inspectorRows, findingRows, mediaRows] = await Promise.all([
    db.select().from(users).where(eq(users.id, report.userId)),
    db.select().from(findings).where(eq(findings.reportId, report.id)).orderBy(asc(findings.orderIndex)),
    db.select().from(media).where(eq(media.reportId, report.id)).orderBy(asc(media.orderIndex)),
  ]);

  const [imported] = report.source === "harness"
    ? await db.select({ renderedArtifactId: harnessInspections.renderedArtifactId }).from(harnessInspections).where(eq(harnessInspections.reportId, report.id)) : [];

  return (
    <ReportView
      report={report}
      inspector={inspectorRows[0] ?? null}
      findingRows={findingRows}
      mediaRows={mediaRows}
      renderedPdfUrl={imported?.renderedArtifactId ? `/r/${slug}/assets/${imported.renderedArtifactId}` : null}
    />
  );
}
