/**
 * Lazy env access. Reading a missing key throws with the variable name so a
 * misconfigured deploy fails loudly at the call site instead of returning
 * `undefined` three layers down.
 */
function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable: ${name}`);
  return v;
}

export const env = {
  get databaseUrl() { return required("DATABASE_URL"); },
  get authSecret() { return required("AUTH_SECRET"); },
  get resendKey() { return required("RESEND_API_KEY"); },
  get anthropicKey() { return required("ANTHROPIC_API_KEY"); },
  get assemblyaiKey() { return required("ASSEMBLYAI_API_KEY"); },
  get stripeSecret() { return required("STRIPE_SECRET_KEY"); },
  get stripeWebhookSecret() { return required("STRIPE_WEBHOOK_SECRET"); },
  get blobToken() { return required("BLOB_READ_WRITE_TOKEN"); },
  /** Shared secret guarding /api/jobs/run and the AssemblyAI callback. */
  get jobSecret() { return required("JOB_SECRET"); },

  get appUrl() {
    return (
      process.env.NEXT_PUBLIC_APP_URL ||
      // Preview databases can have their own report state. Emails and callbacks
      // must return to the deployment that made the change.
      (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : null) ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : null) ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null) ||
      "http://localhost:3000"
    );
  },
  get fromEmail() { return process.env.EMAIL_FROM || "reports@example.com"; },
  // `||` rather than `??`: a variable created in the dashboard with no value
  // arrives as "", which would otherwise price the report at $0.
  get priceCents() { return Number(process.env.REPORT_PRICE_CENTS || 3900); },
  get currency() { return (process.env.REPORT_CURRENCY || "usd").toLowerCase(); },
} as const;
