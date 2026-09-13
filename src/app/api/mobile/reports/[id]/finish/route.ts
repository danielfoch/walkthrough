import { and, asc, eq, isNotNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { clips, reports } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { apiUser, bad, unauthorized } from "@/lib/mobile-auth";

export const runtime = "nodejs";

/**
 * All clips are in. Mark the report uploaded so the dashboard offers payment,
 * exactly as after a browser upload. The first clip stands in as `videoUrl`
 * for code paths that expect one file; the pipeline reads the clip list.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  const { id } = await params;

  const [report] = await db.select().from(reports).where(and(eq(reports.id, id), eq(reports.userId, user.id))).limit(1);
  if (!report || report.source !== "app") return bad("No such report.", 404);
  if (report.status !== "draft" && report.status !== "uploaded") return bad("This report has already been submitted for processing.", 409);

  const done = await db
    .select()
    .from(clips)
    .where(and(eq(clips.reportId, id), isNotNull(clips.uploadedAt)))
    .orderBy(asc(clips.orderIndex));
  if (!done.length) return bad("Upload at least one clip first.");

  const first = done[0];
  await db
    .update(reports)
    .set({
      status: "uploaded",
      statusMessage: `${done.length} clip${done.length === 1 ? "" : "s"} from the app`,
      videoUrl: first.url,
      videoPathname: first.pathname,
      videoSizeBytes: done.reduce((n, c) => n + (c.sizeBytes ?? 0), 0),
      videoDurationSec: done.every((c) => c.durationSec) ? done.reduce((n, c) => n + (c.durationSec ?? 0), 0) : null,
      source: "app",
      updatedAt: new Date(),
    })
    .where(eq(reports.id, id));

  return NextResponse.json({ ok: true, dashboardUrl: `${env.appUrl}/dashboard/reports/${id}` });
}
