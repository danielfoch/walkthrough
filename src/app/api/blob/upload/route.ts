import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, reports } from "@/lib/db";
import { requireUser } from "@/lib/auth";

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
        if (!report || report.userId !== user.id) {
          throw new Error("Report not found.");
        }
        if (report.status !== "draft" && report.status !== "uploaded") {
          throw new Error("This report already has a video in processing.");
        }

        return {
          allowedContentTypes: [
            "video/mp4",
            "video/quicktime",
            "video/x-m4v",
            "video/webm",
            "video/mpeg",
            "application/octet-stream",
          ],
          maximumSizeInBytes: 5 * 1024 * 1024 * 1024,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ reportId, userId: user.id, pathname }),
        };
      },

      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const { reportId } = JSON.parse(tokenPayload ?? "{}") as { reportId?: string };
        if (!reportId) return;
        await db
          .update(reports)
          .set({
            videoUrl: blob.url,
            videoPathname: blob.pathname,
            status: "uploaded",
            updatedAt: new Date(),
          })
          .where(eq(reports.id, reportId));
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
