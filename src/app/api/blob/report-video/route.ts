import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { reportVideoUploadPolicy } from "@/lib/report-videos";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json() as HandleUploadBody;
    const result = await handleUpload({
      body, request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const user = await requireUser();
        if (!user) throw new Error("Not signed in.");
        const payload = JSON.parse(clientPayload ?? "null");
        if (typeof payload?.reportId !== "string" || typeof payload?.clipId !== "string") throw new Error("Invalid video upload.");
        return {
          ...await reportVideoUploadPolicy(payload.reportId, payload.clipId, user.id, pathname),
          validUntil: Date.now() + 2 * 60 * 60 * 1000,
        };
      },
      // The browser confirms each upload through an authenticated endpoint that
      // verifies Blob metadata. There is no callback race before checkout.
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Upload failed." }, { status: 400 });
  }
}
