import { NextResponse } from "next/server";
import { and, eq, lt, or } from "drizzle-orm";
import { db, reports } from "@/lib/db";
import { enqueue } from "@/lib/pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Safety net for reports stranded mid-pipeline — a dropped AssemblyAI webhook,
 * a function killed mid-step. Vercel Cron authenticates with CRON_SECRET.
 */
export async function GET(request: Request) {
  // Fails closed: a missing CRON_SECRET in production would otherwise leave an
  // unauthenticated endpoint that re-queues jobs. Vercel Cron sends this header
  // automatically once the variable is set.
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json({ error: "CRON_SECRET is not configured" }, { status: 503 });
    }
  } else if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const stale = new Date(Date.now() - 10 * 60 * 1000);
  const stranded = await db
    .select({ id: reports.id, status: reports.status })
    .from(reports)
    .where(
      and(
        or(
          eq(reports.status, "queued"),
          eq(reports.status, "transcribing"),
          eq(reports.status, "analyzing"),
          eq(reports.status, "capturing"),
        ),
        lt(reports.updatedAt, stale),
      ),
    )
    .limit(20);

  for (const r of stranded) await enqueue(r.id);

  return NextResponse.json({ requeued: stranded.length, ids: stranded.map((r) => r.id) });
}
