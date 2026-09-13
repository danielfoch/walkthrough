import { hasAcceptedTerms } from "@/lib/legal";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { db, reports } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { MAX_REPORT_VIDEO_BYTES } from "@/lib/video-uploads";

export const runtime = "nodejs";

/**
 * Vercel Blob client uploads. The browser sends the video straight to blob
 * storage and this route only signs the request, so a 3 GB walkthrough never
 * passes through a function (which caps request bodies at 4.5 MB).
 */
export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as HandleUploadBody;

  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const user = await requireUser();
        if (!user) throw new Error("Not signed in.");

        const reportId = String(clientPayload ?? "");
        const [report] = await db.select().from(reports).where(eq(reports.id, reportId));
        if (!report || report.userId !== user.id || report.source !== "web") {
          throw new Error("Report not found.");
        }
        if (!hasAcceptedTerms(report)) throw new Error("Accept the terms from this report in your dashboard before uploading.");
        if (report.status !== "draft" || report.videoUrl || report.videoSizeBytes !== null) {
          throw new Error("This report already has videos uploaded or reserved.");
        }
        if (!pathname.startsWith(`walkthroughs/${reportId}/`)) throw new Error("Invalid video upload path.");

        return {
          allowedContentTypes: [
            "video/mp4",
            "video/quicktime",
            "video/x-m4v",
            "video/webm",
            "video/mpeg",
            "application/octet-stream",
          ],
          maximumSizeInBytes: MAX_REPORT_VIDEO_BYTES,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ reportId, userId: user.id, pathname }),
        };
      },

      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const { reportId, userId } = JSON.parse(tokenPayload ?? "{}") as { reportId?: string; userId?: string };
        if (!reportId || !userId) return;
        await db
          .update(reports)
          .set({
            videoUrl: blob.url,
            videoPathname: blob.pathname,
            status: "uploaded",
            updatedAt: new Date(),
          })
          .where(and(eq(reports.id, reportId), eq(reports.userId, userId), eq(reports.source, "web"),
            eq(reports.status, "draft"), isNull(reports.videoUrl), isNull(reports.videoSizeBytes)));
      },
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 400 },
    );
  }
}
