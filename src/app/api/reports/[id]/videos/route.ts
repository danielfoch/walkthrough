import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { registerReportVideos, VideoUploadError } from "@/lib/report-videos";

export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const body = await request.json().catch(() => null);
  try {
    const videos = await registerReportVideos((await params).id, user.id, body?.videos);
    return NextResponse.json({ videos });
  } catch (error) {
    if (!(error instanceof VideoUploadError)) throw error;
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
}
