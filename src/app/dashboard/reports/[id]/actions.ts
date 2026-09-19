"use server";

import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { head } from "@vercel/blob";
import { db, reports, findings, media } from "@/lib/db";
import { SEVERITIES, COST_BANDS, type MediaItem, type Report, type ReportAnalysis } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { SECTION_KEYS } from "@/lib/domain";
import { publishReport as publishInPipeline } from "@/lib/pipeline";

export type ActionResult = { ok: true } | { ok: false; error: string };

function revalidateReport(report: Report) {
  revalidatePath(`/dashboard/reports/${report.id}`);
  revalidatePath(`/dashboard/reports/${report.id}/preview`);
  revalidatePath(`/r/${report.slug}`);
}

/** One statement validates the entire set and writes all positions atomically. */
export async function reorderFindings(reportId: string, raw: string[]): Promise<ActionResult> {
  const parsed = z.array(z.string().min(1)).min(1).max(1000).safeParse(raw);
  if (!parsed.success || new Set(parsed.data).size !== parsed.data.length) {
    return { ok: false, error: "Include every finding exactly once." };
  }
  const guard = await editableReport(reportId);
  if (!guard.ok) return guard;
  const ids = parsed.data;
  const result = await db.execute(sql`
    with requested as (
      select id, (position - 1)::int as position
      from jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb) with ordinality as item(id, position)
    ), valid as (
      select 1 where
        (select count(*) from finding where report_id = ${reportId}) = ${ids.length}
        and (select count(*) from finding f join requested r on f.id = r.id where f.report_id = ${reportId}) = ${ids.length}
    )
    update finding f set order_index = r.position
    from requested r, valid
    where f.id = r.id and f.report_id = ${reportId}
    returning f.id
  `);
  if (result.rows.length !== ids.length) {
    return { ok: false, error: "The findings changed in another window. Reload the report before reordering again." };
  }
  revalidateReport(guard.report);
  return { ok: true };
}

/** Attach only a verified blob from this finding's authorized upload directory. */
export async function attachFindingPhoto(
  reportId: string, findingId: string, pathname: string,
): Promise<ActionResult & { photo?: MediaItem }> {
  const guard = await editableReport(reportId);
  if (!guard.ok) return guard;
  const [finding] = await db.select({ id: findings.id }).from(findings)
    .where(and(eq(findings.id, findingId), eq(findings.reportId, reportId)));
  const prefix = `finding-photos/${reportId}/${findingId}/`;
  if (!finding || typeof pathname !== "string" || !pathname.startsWith(prefix) ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(pathname.slice(prefix.length))) {
    return { ok: false, error: "This photo doesn't belong to this finding." };
  }
  try {
    const blob = await head(pathname);
    if (blob.pathname !== pathname || !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(blob.contentType) ||
        blob.size <= 0 || blob.size > 10 * 1024 * 1024) {
      return { ok: false, error: "Choose a JPG, PNG, WebP or GIF photo up to 10 MB." };
    }
    // The storage path is the idempotency key if the client retries after a lost response.
    const id = `upload:${pathname}`;
    await db.insert(media).values({
      id, reportId, findingId, type: "image", source: "upload", url: blob.url, pathname: blob.pathname,
      orderIndex: sql`(select coalesce(max(order_index), -1) + 1 from media where finding_id = ${findingId})`,
    }).onConflictDoNothing({ target: media.id });
    const [photo] = await db.select().from(media).where(eq(media.id, id));
    revalidateReport(guard.report);
    return { ok: true, photo };
  } catch {
    return { ok: false, error: "Couldn't save this photo. Check your connection and retry." };
  }
}

/** Remove the report attachment; stored files follow the same lifecycle as deleted findings. */
export async function removeFindingPhoto(reportId: string, findingId: string, photoId: string): Promise<ActionResult> {
  const guard = await editableReport(reportId);
  if (!guard.ok) return guard;
  const [finding] = await db.select({ id: findings.id }).from(findings)
    .where(and(eq(findings.id, findingId), eq(findings.reportId, reportId)));
  if (!finding) return { ok: false, error: "Finding not found." };

  try {
    const [photo] = await db.select().from(media).where(eq(media.id, photoId));
    if (photo && (photo.reportId !== reportId || photo.findingId !== findingId || photo.type !== "image")) {
      return { ok: false, error: "This photo doesn't belong to this finding." };
    }
    // Delete the attachment and its cover reference atomically. A missing row
    // is already removed, so retrying after a lost response is safe.
    await db.execute(sql`
      with removed as (
        delete from media
        where id = ${photoId} and report_id = ${reportId} and finding_id = ${findingId} and type = 'image'
        returning url
      )
      update report set cover_image_url = null, updated_at = now()
      where id = ${reportId} and cover_image_url in (select url from removed)
    `);
    revalidateReport(guard.report);
    return { ok: true };
  } catch {
    return { ok: false, error: "Couldn't remove this photo. Check your connection and retry." };
  }
}

const EDITABLE = new Set(["review", "ready"]);

type Guard = { ok: false; error: string } | { ok: true; report: Report };

/** Every action below runs through this: signed in, owns the report, report is in an editable state. */
async function editableReport(reportId: string): Promise<Guard> {
  const user = await requireUser();
  if (!user) return { ok: false, error: "You're signed out. Reload and sign in again." };
  const [report] = await db
    .select()
    .from(reports)
    .where(and(eq(reports.id, reportId), eq(reports.userId, user.id)));
  if (!report) return { ok: false, error: "Report not found." };
  if (!EDITABLE.has(report.status)) return { ok: false, error: "This report can't be edited right now." };
  return { ok: true, report };
}

const FindingInput = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1, "Give the finding a title.").max(200),
  severity: z.enum(SEVERITIES),
  section: z.enum(SECTION_KEYS as [string, ...string[]]),
  location: z.string().trim().max(200).nullable(),
  costBand: z.enum(COST_BANDS).nullable(),
  whatWeFound: z.string().trim().min(1, "Describe what you found.").max(4000),
  whatItMeans: z.string().trim().min(1, "Explain what it means for the buyer.").max(4000),
  whatToDo: z.string().trim().min(1, "Say what they should do next.").max(4000),
});
export type FindingInput = z.infer<typeof FindingInput>;

export async function updateFinding(raw: FindingInput): Promise<ActionResult> {
  const parsed = FindingInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  const input = parsed.data;

  const [row] = await db
    .select({ reportId: findings.reportId })
    .from(findings)
    .where(eq(findings.id, input.id));
  if (!row) return { ok: false, error: "Finding not found." };

  const guard = await editableReport(row.reportId);
  if (!guard.ok) return { ok: false, error: guard.error };

  await db
    .update(findings)
    .set({
      title: input.title,
      severity: input.severity,
      section: input.section,
      location: input.location || null,
      costBand: input.costBand,
      whatWeFound: input.whatWeFound,
      whatItMeans: input.whatItMeans,
      whatToDo: input.whatToDo,
    })
    .where(eq(findings.id, input.id));

  revalidatePath(`/dashboard/reports/${row.reportId}`);
  return { ok: true };
}

export async function deleteFinding(id: string): Promise<ActionResult> {
  const [row] = await db.select({ reportId: findings.reportId }).from(findings).where(eq(findings.id, id));
  if (!row) return { ok: false, error: "Finding not found." };

  const guard = await editableReport(row.reportId);
  if (!guard.ok) return { ok: false, error: guard.error };

  // Media rows cascade with the finding.
  await db.delete(findings).where(eq(findings.id, id));
  revalidatePath(`/dashboard/reports/${row.reportId}`);
  return { ok: true };
}

export async function createFinding(reportId: string): Promise<ActionResult & { id?: string }> {
  const guard = await editableReport(reportId);
  if (!guard.ok) return { ok: false, error: guard.error };

  const [{ next }] = await db
    .select({ next: sql<number>`coalesce(max(${findings.orderIndex}), -1)::int + 1` })
    .from(findings)
    .where(eq(findings.reportId, reportId));

  const [created] = await db
    .insert(findings)
    .values({
      reportId,
      orderIndex: next,
      section: "other",
      severity: "note",
      title: "New finding",
      whatWeFound: "Describe what you observed.",
      whatItMeans: "Explain, in plain language, why this matters to the buyer.",
      whatToDo: "Say what they should do about it and who to call.",
    })
    .returning({ id: findings.id });

  revalidatePath(`/dashboard/reports/${reportId}`);
  return { ok: true, id: created.id };
}

const AnalysisInput = z.object({
  headline: z.string().trim().min(1, "The report needs a headline.").max(300),
  overview: z.string().trim().max(4000),
  conditionSummary: z.string().trim().max(4000),
  topPriorities: z.array(z.string().trim().min(1).max(500)).max(12),
  positives: z.array(z.string().trim().min(1).max(500)).max(12),
  scopeNotes: z.string().trim().max(4000).nullable(),
});
export type AnalysisInput = z.infer<typeof AnalysisInput>;

export async function updateAnalysis(reportId: string, raw: AnalysisInput): Promise<ActionResult> {
  const parsed = AnalysisInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const guard = await editableReport(reportId);
  if (!guard.ok) return { ok: false, error: guard.error };

  const analysis: ReportAnalysis = { ...parsed.data, scopeNotes: parsed.data.scopeNotes || null };
  await db.update(reports).set({ analysis, updatedAt: new Date() }).where(eq(reports.id, reportId));

  revalidatePath(`/dashboard/reports/${reportId}`);
  return { ok: true };
}

export async function publishReport(reportId: string): Promise<ActionResult> {
  const guard = await editableReport(reportId);
  if (!guard.ok) return { ok: false, error: guard.error };

  try {
    if (guard.report.source === "harness") {
      const { harnessInspections } = await import("@/lib/db/schema");
      const { publishInspection } = await import("@/lib/harness/service");
      const [imported] = await db.select({ id: harnessInspections.id }).from(harnessInspections).where(eq(harnessInspections.reportId, reportId));
      if (!imported || !guard.report.termsVersion || !guard.report.termsAcceptedAt) return { ok: false, error: "This imported report is missing its intake record." };
      await publishInspection({ userId: guard.report.userId, keyId: "dashboard", termsVersion: guard.report.termsVersion, termsAcceptedAt: guard.report.termsAcceptedAt }, imported.id, { approved: true });
    } else {
      await publishInPipeline(reportId);
    }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not publish." };
  }

  revalidatePath(`/dashboard/reports/${reportId}`);
  revalidatePath(`/r/${guard.report.slug}`);
  return { ok: true };
}
