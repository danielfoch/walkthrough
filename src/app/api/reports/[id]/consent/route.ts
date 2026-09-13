import { NextResponse } from "next/server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, reports } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { hasAcceptedTerms, parseConsent } from "@/lib/legal";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };

/** Acceptance for existing reports that predate the upload consent step. */
export async function POST(request: Request, { params }: Context) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await params;
  const [report] = await db.select().from(reports).where(and(eq(reports.id, id), eq(reports.userId, user.id)));
  if (!report) return NextResponse.json({ error: "Report not found" }, { status: 404 });
  const consent = parseConsent(await request.json().catch(() => null));
  if (!consent.ok) return NextResponse.json({ error: consent.error }, { status: 400 });
  // Retries must never change the original choice or reverse a withdrawal.
  if (hasAcceptedTerms(report)) return NextResponse.json({ ok: true });
  const saved = await db.update(reports).set({ ...consent.value, updatedAt: new Date() })
    .where(and(eq(reports.id, id), eq(reports.userId, user.id), isNull(reports.termsAcceptedAt)))
    .returning({ id: reports.id });
  if (!saved.length) return NextResponse.json({ error: "Consent changed. Refresh this report and try again." }, { status: 409 });
  return NextResponse.json({ ok: true });
}

/** Withdrawal is available at every report status and retains the original consent evidence. */
export async function DELETE(_request: Request, { params }: Context) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await params;
  const saved = await db.update(reports).set({
    modelImprovementConsent: sql`case
      when ${reports.modelImprovementConsent} is null then null
      when ${reports.modelImprovementConsent}->>'withdrawnAt' is not null then ${reports.modelImprovementConsent}
      else jsonb_set(${reports.modelImprovementConsent}, '{withdrawnAt}', to_jsonb(${new Date().toISOString()}::text))
    end`,
    updatedAt: new Date(),
  }).where(and(eq(reports.id, id), eq(reports.userId, user.id))).returning({ id: reports.id });
  if (!saved.length) return NextResponse.json({ error: "Report not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
