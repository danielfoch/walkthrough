import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { Resend } from "resend";
import { del, put } from "@vercel/blob";
import { sql } from "drizzle-orm";
import { db } from "./db";
import { env } from "./env";
import { ffmpegVersion } from "./frames";
import { stripe } from "./stripe";

export type Check = { name: string; ok: boolean; detail: string; hint?: string };

const REQUIRED_ENV = [
  "DATABASE_URL", "AUTH_SECRET", "RESEND_API_KEY", "EMAIL_FROM", "ASSEMBLYAI_API_KEY",
  "ANTHROPIC_API_KEY", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "BLOB_READ_WRITE_TOKEN",
  "JOB_SECRET", "CRON_SECRET",
];

function withTimeout<T>(p: Promise<T>, ms = 12_000): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`timed out after ${ms / 1000}s`)), ms)),
  ]);
}

async function check(name: string, hint: string, run: () => Promise<string>): Promise<Check> {
  try {
    return { name, ok: true, detail: await withTimeout(run()) };
  } catch (err) {
    return { name, ok: false, detail: err instanceof Error ? err.message : String(err), hint };
  }
}

/**
 * Exercises every external dependency with a real (read-only or self-cleaning)
 * call. Values of secrets are never returned — only whether they work.
 */
export async function runChecks(): Promise<Check[]> {
  const fromDomain = env.fromEmail.split("@")[1] ?? "";

  return Promise.all([
    check("Environment variables", "Add the missing variables in Vercel → Settings → Environment Variables, then redeploy.", async () => {
      const missing = REQUIRED_ENV.filter((k) => !process.env[k]);
      if (missing.length) throw new Error(`missing: ${missing.join(", ")}`);
      return `${REQUIRED_ENV.length}/${REQUIRED_ENV.length} set`;
    }),

    check("Public URL", "Set NEXT_PUBLIC_APP_URL to the https origin clients and webhooks should use.", async () => {
      const u = new URL(env.appUrl);
      if (u.protocol !== "https:") throw new Error(`${env.appUrl} is not https`);
      return env.appUrl;
    }),

    check("Database", "Migrations run during deploy; if tables are missing, check the build log for the migrate step.", async () => {
      const rows = (await db.execute(
        sql`select count(*)::int as n from information_schema.tables where table_schema = 'public'`,
      )) as unknown as { rows?: { n: number }[] } | { n: number }[];
      const n = Array.isArray(rows) ? rows[0]?.n : rows.rows?.[0]?.n;
      if (!n || n < 8) throw new Error(`${n ?? 0} tables found, expected 8`);
      return `${n} tables`;
    }),

    check("ffmpeg", "The binary is traced into the job runner by next.config.ts; check the build log for ffmpeg-static's install step.", async () => {
      const line = await ffmpegVersion();
      return line.replace(/ Copyright.*$/, "");
    }),

    check("Blob storage", "Create a Blob store in Vercel → Storage and connect it to this project; that sets BLOB_READ_WRITE_TOKEN.", async () => {
      const blob = await put("diagnostics/ping.txt", `ok ${Date.now()}`, {
        access: "public",
        token: env.blobToken,
        addRandomSuffix: false,
        allowOverwrite: true,
      });
      await del(blob.url, { token: env.blobToken });
      return `write + delete OK on ${new URL(blob.url).host}`;
    }),

    check("AssemblyAI", "Check ASSEMBLYAI_API_KEY.", async () => {
      const r = await fetch("https://api.assemblyai.com/v2/transcript?limit=1", {
        headers: { authorization: env.assemblyaiKey },
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return "authenticated";
    }),

    check("Anthropic", "Check ANTHROPIC_API_KEY.", async () => {
      const page = await new Anthropic({ apiKey: env.anthropicKey }).models.list({ limit: 1 });
      return `authenticated (${page.data[0]?.id ?? "models visible"})`;
    }),

    check("Resend", `Verify the domain ${fromDomain} in Resend → Domains. Magic links won't deliver until it's verified.`, async () => {
      const res = await new Resend(env.resendKey).domains.list();
      if (res.error) throw new Error(res.error.message);
      const domains = res.data?.data ?? [];
      const match = domains.find((d) => d.name === fromDomain);
      if (!match) throw new Error(`${fromDomain} is not added to this Resend account`);
      if (match.status !== "verified") throw new Error(`${fromDomain} is "${match.status}", not verified`);
      return `${fromDomain} verified`;
    }),

    check("Stripe", "Check STRIPE_SECRET_KEY.", async () => {
      const bal = await stripe().balance.retrieve();
      return bal.livemode ? "live key" : "test key (use card 4242 4242 4242 4242)";
    }),

    check("Stripe webhook", `In Stripe → Developers → Webhooks, add ${env.appUrl}/api/webhooks/stripe for checkout.session.completed and copy its signing secret into STRIPE_WEBHOOK_SECRET.`, async () => {
      if (!env.stripeWebhookSecret.startsWith("whsec_")) throw new Error("STRIPE_WEBHOOK_SECRET doesn't look like a signing secret");
      return "secret present — delivery is only proven by a real checkout";
    }),

    check("Cron sweeper", "Set CRON_SECRET so /api/jobs/sweep can re-queue stalled reports.", async () => {
      if (!process.env.CRON_SECRET) throw new Error("CRON_SECRET not set");
      return "every 10 minutes";
    }),
  ]);
}
