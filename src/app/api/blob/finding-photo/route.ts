import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, reports, findings } from "@/lib/db";
import { requireUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json() as HandleUploadBody;
    const result = await handleUpload({
      request, body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const user = await requireUser();
        if (!user) throw new Error("Not signed in.");
        const { reportId, findingId } = JSON.parse(clientPayload ?? "{}");
        if (typeof reportId !== "string" || typeof findingId !== "string") throw new Error("Invalid finding.");
        const [row] = await db.select({ status: reports.status }).from(reports)
          .innerJoin(findings, eq(findings.reportId, reports.id))
          .where(and(eq(reports.id, reportId), eq(reports.userId, user.id), eq(findings.id, findingId)));
        if (!row || !["review", "ready"].includes(row.status)) throw new Error("This finding can't be edited right now.");
        const prefix = `finding-photos/${reportId}/${findingId}/`;
        if (!pathname.startsWith(prefix) || !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(pathname.slice(prefix.length))) {
          throw new Error("Invalid photo path.");
        }
        return {
          allowedContentTypes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
          maximumSizeInBytes: 10 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
      // The browser finalizes through attachFindingPhoto, which verifies storage metadata.
      // This also works on localhost, where Blob cannot deliver a webhook.
      onUploadCompleted: async () => {},
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Photo upload failed." }, { status: 400 });
  }
}
