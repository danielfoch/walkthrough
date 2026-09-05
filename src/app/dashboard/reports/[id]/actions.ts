"use server";

import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, reports, findings } from "@/lib/db";
import { SEVERITIES, COST_BANDS, type Report, type ReportAnalysis } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { SECTION_KEYS } from "@/lib/domain";
import { publishReport as publishInPipeline } from "@/lib/pipeline";

export type ActionResult = { ok: true } | { ok: false; error: string };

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
    await publishInPipeline(reportId);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not publish." };
  }

  revalidatePath(`/dashboard/reports/${reportId}`);
  revalidatePath(`/r/${guard.report.slug}`);
  return { ok: true };
}
