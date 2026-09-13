import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { confirmReportVideo, VideoUploadError } from "@/lib/report-videos";

export const runtime = "nodejs";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string; clipId: string }> }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id, clipId } = await params;
  try {
    return NextResponse.json(await confirmReportVideo(id, clipId, user.id));
  } catch (error) {
    if (!(error instanceof VideoUploadError)) throw error;
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
}
