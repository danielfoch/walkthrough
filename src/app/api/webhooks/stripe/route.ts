import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import { db, reports } from "@/lib/db";
import { env } from "@/lib/env";
import { stripe } from "@/lib/stripe";
import { enqueue } from "@/lib/pipeline";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });

  // Signature verification needs the exact bytes Stripe signed, so the body is
  // read as raw text before any JSON parsing.
  const raw = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, signature, env.stripeWebhookSecret);
  } catch (err) {
    return NextResponse.json(
      { error: `Signature verification failed: ${err instanceof Error ? err.message : ""}` },
      { status: 400 },
    );
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const reportId = session.metadata?.reportId ?? session.client_reference_id;

    if (reportId && session.payment_status === "paid") {
      const [report] = await db.select().from(reports).where(eq(reports.id, reportId));

      // Stripe retries webhooks; only the first delivery should queue work.
      if (report && !report.paidAt) {
        await db
          .update(reports)
          .set({
            status: "queued",
            statusMessage: "Paid. Your report is queued.",
            paidAt: new Date(),
            amountCents: session.amount_total ?? env.priceCents,
            stripePaymentIntentId:
              typeof session.payment_intent === "string" ? session.payment_intent : null,
            updatedAt: new Date(),
          })
          .where(eq(reports.id, reportId));

        await enqueue(reportId);
      }
    }
  }

  return NextResponse.json({ received: true });
}
