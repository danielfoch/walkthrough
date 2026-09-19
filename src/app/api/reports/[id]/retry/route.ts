import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, reports } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { enqueue } from "@/lib/pipeline";

export const runtime = "nodejs";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const [report] = await db.select().from(reports).where(eq(reports.id, id));
  if (!report || report.userId !== user.id) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }
  if (report.source === "harness") return NextResponse.json({ error: "Resume this report in your connected AI." }, { status: 409 });
  if (report.status !== "failed") {
    return NextResponse.json({ error: "This report is not in a failed state." }, { status: 400 });
  }
  if (!report.paidAt) {
    return NextResponse.json({ error: "This report has not been paid for." }, { status: 400 });
  }

  // Resume from the furthest point whose output already exists, so a retry
  // doesn't re-run (and re-bill) transcription or analysis unnecessarily.
  const resumeAt = report.transcript
    ? report.analysis
      ? ("capturing" as const)
      : ("analyzing" as const)
    : ("queued" as const);

  await db
    .update(reports)
    .set({ status: resumeAt, error: null, statusMessage: "Retrying.", updatedAt: new Date() })
    .where(eq(reports.id, report.id));

  await enqueue(report.id);
  return NextResponse.json({ ok: true, resumedAt: resumeAt });
}
