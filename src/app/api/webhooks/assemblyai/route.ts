import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, reports } from "@/lib/db";
import { env } from "@/lib/env";
import { enqueue, failReport } from "@/lib/pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * AssemblyAI has no request signing, so the callback URL carries a shared
 * secret and the transcript is re-fetched from the API rather than trusted from
 * the request body.
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("secret") !== env.jobSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as { transcript_id?: string; status?: string };
  const transcriptId = body.transcript_id;
  if (!transcriptId) return NextResponse.json({ error: "transcript_id required" }, { status: 400 });

  const [report] = await db
    .select()
    .from(reports)
    .where(eq(reports.transcriptExternalId, transcriptId));

  if (!report) return NextResponse.json({ ok: true, note: "Unknown transcript." });

  if (body.status === "error") {
    await failReport(report.id, "Transcription failed. The audio may be silent or corrupted.");
    return NextResponse.json({ ok: true });
  }

  await enqueue(report.id);
  return NextResponse.json({ ok: true });
}
