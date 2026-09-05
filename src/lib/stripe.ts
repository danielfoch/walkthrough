import "server-only";
import Stripe from "stripe";
import { env } from "./env";

let _stripe: Stripe | null = null;
export function stripe(): Stripe {
  if (!_stripe) _stripe = new Stripe(env.stripeSecret, { apiVersion: "2026-08-26.dahlia" });
  return _stripe;
}

export async function createReportCheckout(args: {
  reportId: string;
  address: string;
  userEmail?: string | null;
}) {
  return stripe().checkout.sessions.create({
    mode: "payment",
    customer_email: args.userEmail ?? undefined,
    // Idempotency at the Stripe level: one open checkout per report.
    client_reference_id: args.reportId,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: env.currency,
          unit_amount: env.priceCents,
          product_data: {
            name: "Inspection report",
            description: args.address,
          },
        },
      },
    ],
    metadata: { reportId: args.reportId },
    payment_intent_data: { metadata: { reportId: args.reportId } },
    success_url: `${env.appUrl}/dashboard/reports/${args.reportId}?paid=1`,
    cancel_url: `${env.appUrl}/dashboard/reports/${args.reportId}?canceled=1`,
  });
}
