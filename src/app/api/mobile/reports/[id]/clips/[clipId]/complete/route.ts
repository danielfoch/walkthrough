import { head } from "@vercel/blob";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { clips, reports } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { apiUser, bad, readJson, unauthorized } from "@/lib/mobile-auth";

export const runtime = "nodejs";

/** The phone says the PUT finished; confirm the object exists and record its URL. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string; clipId: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  const { id, clipId } = await params;
  const body = await readJson<{ durationSec?: number | null }>(req);

  const [row] = await db
    .select({ clip: clips, report: reports })
    .from(clips)
    .innerJoin(reports, eq(reports.id, clips.reportId))
    .where(and(eq(clips.id, clipId), eq(clips.reportId, id), eq(reports.userId, user.id), eq(reports.source, "app")))
    .limit(1);
  if (!row) return bad("No such clip.", 404);
  if (row.report.status !== "draft" && row.report.status !== "uploaded") return bad("This report has already been submitted for processing.", 409);

  let meta;
  try {
    meta = await head(row.clip.pathname, { token: env.blobToken });
  } catch {
    return bad("The upload hasn't landed in storage yet. Try again in a moment.", 409);
  }

  const durationSec = typeof body?.durationSec === "number" && body.durationSec > 0 ? body.durationSec : row.clip.durationSec;
  await db
    .update(clips)
    .set({ url: meta.url, sizeBytes: meta.size, contentType: meta.contentType, durationSec, uploadedAt: new Date() })
    .where(eq(clips.id, clipId));
  return NextResponse.json({ ok: true, url: meta.url });
}
