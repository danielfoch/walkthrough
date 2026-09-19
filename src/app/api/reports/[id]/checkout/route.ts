import { hasAcceptedTerms } from "@/lib/legal";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, reports } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { createReportCheckout } from "@/lib/stripe";
import { formatAddress } from "@/lib/domain";
import { waitForUpload } from "@/lib/wait-for-upload";

export const runtime = "nodejs";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    return await startCheckout((await params).id);
  } catch (error) {
    const missingPaymentKey = error instanceof Error &&
      error.message === "Missing required environment variable: STRIPE_SECRET_KEY";
    console.error("checkout: failed", {
      reason: missingPaymentKey ? "STRIPE_SECRET_KEY is missing" : "Unable to create checkout",
      type: error instanceof Error ? error.name : "UnknownError",
    });
    return NextResponse.json({
      error: missingPaymentKey
        ? "Payments are not set up for this beta yet. Your video is saved. Please contact the app owner."
        : "Payment could not be started. Please try again in a moment.",
    }, { status: missingPaymentKey ? 503 : 500 });
  }
}

async function startCheckout(id: string) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const report = await waitForUpload(async () => {
    const [ownedReport] = await db.select().from(reports)
      .where(and(eq(reports.id, id), eq(reports.userId, user.id)));
    return ownedReport;
  });
  if (!report) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }
  if (report.source === "harness") return NextResponse.json({ error: "This report is processed by your connected AI." }, { status: 409 });
  if (!report.videoUrl) {
    return NextResponse.json(
      { error: "The video upload has not been confirmed yet. Try continuing again in a moment." },
      { status: 409 },
    );
  }
  if (report.paidAt) {
    return NextResponse.json({ error: "This report is already paid for." }, { status: 400 });
  }

  if (!hasAcceptedTerms(report)) {
    return NextResponse.json({ error: "Accept the terms from this report in your dashboard before payment." }, { status: 409 });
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
