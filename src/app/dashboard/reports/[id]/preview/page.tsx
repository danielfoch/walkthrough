import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db, reports, findings, media, users, harnessInspections } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ReportView } from "@/components/report/ReportView";

export const dynamic = "force-dynamic";

/** The client's view, gated on ownership instead of the client password. */
export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) notFound();

  const [report] = await db
    .select()
    .from(reports)
    .where(and(eq(reports.id, id), eq(reports.userId, user.id)));
  if (!report || (report.status !== "review" && report.status !== "ready")) notFound();

  const [inspectorRows, findingRows, mediaRows] = await Promise.all([
    db.select().from(users).where(eq(users.id, report.userId)),
    db.select().from(findings).where(eq(findings.reportId, report.id)).orderBy(asc(findings.orderIndex)),
    db.select().from(media).where(eq(media.reportId, report.id)).orderBy(asc(media.orderIndex)),
  ]);
  const [imported] = report.source === "harness"
    ? await db.select({ renderedArtifactId: harnessInspections.renderedArtifactId }).from(harnessInspections).where(eq(harnessInspections.reportId, report.id)) : [];

  return (
    <>
      <div className="no-print sticky top-0 z-40 flex items-center justify-between gap-4 bg-[var(--color-ink)] px-4 py-2 text-[12.5px] text-white sm:px-6">
        <span>
          <strong className="font-semibold">Preview</strong>
          <span className="text-white/60"> — this is what your client will see.</span>
        </span>
        <Link href={`/dashboard/reports/${report.id}`} className="shrink-0 underline underline-offset-2 hover:text-white/80">
          Back to editing
        </Link>
      </div>
      <ReportView
        report={report}
        inspector={inspectorRows[0] ?? null}
        findingRows={findingRows}
        mediaRows={mediaRows}
        renderedPdfUrl={imported?.renderedArtifactId ? `/r/${report.slug}/assets/${imported.renderedArtifactId}` : null}
      />
    </>
  );
}
