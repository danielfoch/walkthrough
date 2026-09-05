import { NextResponse, after } from "next/server";
import { env } from "@/lib/env";
import { failReport, runUntilBudget } from "@/lib/pipeline";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/**
 * Pipeline runner. Acknowledges immediately and does the work in `after()`, so
 * callers — the Stripe webhook in particular, which Stripe will retry if it
 * doesn't get a fast 200 — are never left holding the connection for the
 * length of a transcription or a frame-capture pass.
 *
 * Failures are recorded on the report row and emailed to the inspector rather
 * than surfaced in this response, since nothing is listening to it by then.
 */
export async function POST(request: Request) {
  if (request.headers.get("x-job-secret") !== env.jobSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { reportId } = (await request.json()) as { reportId?: string };
  if (!reportId) return NextResponse.json({ error: "reportId required" }, { status: 400 });

  after(async () => {
    try {
      await runUntilBudget(reportId);
    } catch (err) {
      await failReport(reportId, err instanceof Error ? err.message : "Processing failed.");
    }
  });

  return NextResponse.json({ ok: true, accepted: reportId });
}
