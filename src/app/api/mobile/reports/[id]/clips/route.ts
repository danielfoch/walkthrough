import { issueSignedToken, presignUrl } from "@vercel/blob";
import { and, eq, isNull } from "drizzle-orm";
import { nanoid } from "nanoid";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { clips, reports } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { apiUser, bad, readJson, unauthorized } from "@/lib/mobile-auth";

export const runtime = "nodejs";

const ALLOWED = ["video/mp4", "video/quicktime"];
/** One PUT per clip. A 20-minute 1080p phone clip is ~2.5 GB; this leaves room. */
const MAX_BYTES = 5 * 1024 ** 3;
const TICKET_MINUTES = 120;

type Body = { stepKey?: string; stepLabel?: string; orderIndex?: number; contentType?: string; sizeBytes?: number };

/**
 * Issue a presigned PUT so the phone uploads straight to Blob storage. The
 * ticket is bound to one pathname, one content type and a size ceiling, and
 * expires; nothing the phone holds can write anywhere else.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  const { id } = await params;
  const body = await readJson<Body>(req);

  const contentType = String(body?.contentType ?? "");
  if (!ALLOWED.includes(contentType)) return bad("Clips must be MP4 or QuickTime video.");
  const sizeBytes = Number(body?.sizeBytes ?? 0);
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) return bad("Clip size is missing.");
  if (sizeBytes > MAX_BYTES) return bad("That clip is too large to upload in one piece. Record shorter stops.");
  const orderIndex = Math.max(0, Math.floor(Number(body?.orderIndex ?? 0)) || 0);

  const [report] = await db
    .select({ id: reports.id, status: reports.status })
    .from(reports)
    .where(and(eq(reports.id, id), eq(reports.userId, user.id), eq(reports.source, "app")))
    .limit(1);
  if (!report) return bad("No such report.", 404);
  if (report.status !== "draft" && report.status !== "uploaded") return bad("This report is already being processed.", 409);

  // A retried upload for the same slot supersedes any ticket that never landed.
  await db.delete(clips).where(and(eq(clips.reportId, report.id), eq(clips.orderIndex, orderIndex), isNull(clips.uploadedAt)));

  const ext = contentType === "video/mp4" ? "mp4" : "mov";
  const pathname = `reports/${report.id}/clips/${String(orderIndex).padStart(3, "0")}-${nanoid(8)}.${ext}`;
  const validUntil = Date.now() + TICKET_MINUTES * 60_000;

  const [clip] = await db
    .insert(clips)
    .values({
      reportId: report.id,
      orderIndex,
      stepKey: body?.stepKey?.slice(0, 64) ?? null,
      stepLabel: body?.stepLabel?.slice(0, 120) ?? null,
      pathname,
      contentType,
      sizeBytes,
    })
    .returning({ id: clips.id });

  const signed = await issueSignedToken({
    pathname,
    operations: ["put"],
    validUntil,
    allowedContentTypes: [contentType],
    maximumSizeInBytes: sizeBytes + 1024 * 1024,
    token: env.blobToken,
  });
  const presigned = await presignUrl(signed, { operation: "put", pathname, access: "public" });
  const extraHeaders = (presigned as { headers?: Record<string, string> }).headers ?? {};

  return NextResponse.json({
    clipId: clip.id,
    uploadUrl: presigned.presignedUrl,
    pathname,
    method: "PUT",
    headers: { "content-type": contentType, ...extraHeaders },
    validUntil,
  });
}
