import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, reports } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { createReportCheckout } from "@/lib/stripe";
import { formatAddress } from "@/lib/domain";

export const runtime = "nodejs";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const [report] = await db.select().from(reports).where(eq(reports.id, id));
  if (!report || report.userId !== user.id) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }
  if (!report.videoUrl) {
    return NextResponse.json({ error: "Upload a walkthrough video first." }, { status: 400 });
  }
  if (report.paidAt) {
    return NextResponse.json({ error: "This report is already paid for." }, { status: 400 });
  }

  const session = await createReportCheckout({
    reportId: report.id,
    address: formatAddress(report),
    userEmail: user.email,
  });

  await db
    .update(reports)
    .set({ stripeSessionId: session.id, status: "awaiting_payment", updatedAt: new Date() })
    .where(eq(reports.id, report.id));

  return NextResponse.json({ url: session.url });
}
