import { and, eq } from "drizzle-orm";
import { get } from "@vercel/blob";
import { db } from "@/lib/db";
import { harnessArtifacts, reports } from "@/lib/db/schema";
import { requireUser } from "@/lib/auth";
import { hasAccess } from "@/lib/report-access";
import { requireHarnessPrincipal } from "@/lib/harness/auth";
import { apiErrorResponse } from "@/lib/harness/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The existing report cookie is scoped to /r/{slug}, including these assets. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string; assetId: string }> }) {
  try {
    const { slug, assetId } = await params;
    const [row] = await db.select({ artifact: harnessArtifacts, report: reports }).from(harnessArtifacts)
      .innerJoin(reports, eq(reports.id, harnessArtifacts.reportId))
      .where(and(eq(harnessArtifacts.id, assetId), eq(reports.slug, slug))).limit(1);
    const missing = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
    if (!row || !row.artifact.uploadedAt) return missing();
    let owner = false;
    if (req.headers.has("authorization")) {
      owner = (await requireHarnessPrincipal(req)).userId === row.report.userId;
    } else {
      owner = (await requireUser())?.id === row.report.userId;
    }
    if (!owner && !(row.report.status === "ready" && await hasAccess(slug))) return missing();
    const token = process.env.HARNESS_BLOB_READ_WRITE_TOKEN;
    if (!token) return new Response("Private storage is unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
    const blob = await get(row.artifact.pathname, { access: "private", token });
    if (!blob || blob.statusCode !== 200) return missing();
    return new Response(blob.stream, { headers: {
      "Content-Type": row.artifact.contentType,
      "Content-Disposition": row.artifact.kind === "pdf" ? 'attachment; filename="inspection-report.pdf"' : "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox; default-src 'none'",
      "Referrer-Policy": "no-referrer",
    } });
  } catch (error) { return apiErrorResponse(error); }
}
