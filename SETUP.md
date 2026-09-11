# Deploying to Vercel

Roughly 20 minutes end to end. Steps 1–3 can be done in any order.

---

## 1. Accounts and keys

| Service | What you need | Where |
|---|---|---|
| **Anthropic** | API key | console.anthropic.com → API Keys |
| **AssemblyAI** | API key | assemblyai.com → Dashboard |
| **Stripe** | Secret key | dashboard.stripe.com → Developers → API keys |
| **Resend** | API key **and a verified sending domain** | resend.com → API Keys, then Domains |

Resend's domain verification is the one with a wait — it needs DNS records and can
take a few minutes to propagate. Start it first. Until it's verified, magic-link
sign-in won't deliver.

---

## 2. Push the code to Vercel

From the project directory:

```bash
vercel
```

Accept the defaults. This creates the project and links the directory. Don't
deploy to production yet — environment variables come first.

---

## 3. Provision storage

In the Vercel dashboard for the new project, under **Storage**:

- **Create a Neon Postgres database.** This sets `DATABASE_URL` automatically.
- **Create a Blob store.** This sets `BLOB_READ_WRITE_TOKEN` automatically.

---

## 4. Set the remaining environment variables

The quickest way — from the project directory, in your own terminal:

```bash
./scripts/set-secrets.sh
```

It prompts for each key with hidden input, saves it for Production and
Preview, and redeploys. Or add them by hand under **Settings → Environment
Variables**:

```
AUTH_SECRET            openssl rand -base64 32
JOB_SECRET             openssl rand -hex 32
CRON_SECRET            openssl rand -hex 32
ANTHROPIC_API_KEY      sk-ant-...
ASSEMBLYAI_API_KEY     ...
STRIPE_SECRET_KEY      sk_live_... (or sk_test_... to start)
RESEND_API_KEY         re_...
EMAIL_FROM             reports@yourverifieddomain.com
REPORT_PRICE_CENTS     3900
REPORT_CURRENCY        usd
```

`STRIPE_WEBHOOK_SECRET` comes in step 6, after you have a live URL.

Leave `NEXT_PUBLIC_APP_URL` unset on Vercel — it derives the origin from
`VERCEL_PROJECT_PRODUCTION_URL`.

> **Sensitive variables can be saved empty, and you can't tell.** If your team
> enforces sensitive environment variables, a variable stored with no value
> looks identical to a real one in the dashboard and the CLI. The app is the
> only thing that can tell you — sign in and open **/dashboard/system**; a red
> "Environment variables" row names exactly which ones are missing.

---

## 5. Database schema — automatic

Migrations run during the build (`scripts/migrate.ts`) and again on every server
cold start (`src/instrumentation.ts`). Vercel provides sensitive variables to
both builds and functions; their values are hidden in the dashboard, not from
the application.

A Vercel build now stops if `DATABASE_URL` is missing or empty. Connect the
intended Neon database and set its real connection string for the deployment's
environment before retrying. A variable name appearing in the dashboard does
not prove that the running app has a usable value. Changes take effect on a new
deployment. Local UI builds can still run without a database.

---

## 6. Deploy, then wire the Stripe webhook

```bash
vercel --prod
```

Note the production URL, then in **Stripe → Developers → Webhooks → Add endpoint**:

- **URL**: `https://<your-domain>/api/webhooks/stripe`
- **Event**: `checkout.session.completed`

Copy the signing secret (`whsec_...`) into Vercel as `STRIPE_WEBHOOK_SECRET`, then
redeploy so the new variable is picked up:

```bash
vercel --prod
```

> The webhook is what starts processing. If it isn't wired, inspectors will be
> charged and their reports will sit in `queued` forever.

---

## 7. Verify

1. Open the production URL and sign in with your own email. The magic link should
   arrive within a few seconds — if it doesn't, Resend's domain isn't verified.
   Then open **/dashboard/system**: it makes a real call to every dependency
   (database, storage, ffmpeg, all four APIs, your Resend domain) and shows
   pass/fail with a fix for anything red. Don't generate a report until it's
   all green.
2. Create a report and upload a short narrated test video. Two or three minutes
   of real narration is enough; describe a few issues out loud.
3. Pay with Stripe test card `4242 4242 4242 4242`, any future expiry, any CVC.
4. Watch the status advance on the report page. It refreshes itself.
5. When it reaches **Ready for review**, edit a finding, hit *Preview as client*,
   then *Publish to client*. Publishing is what sends the client email.
6. Open the client link in a private window and enter the password.

A five-minute walkthrough typically costs well under a dollar to process
(AssemblyAI is billed per audio-hour, Claude per token) against a $39 report
price, so the margin is comfortable. Check your real numbers on the first few.

---

## Operational notes

**The cron sweeper** runs every 10 minutes (`vercel.json`) and re-queues any
report stalled mid-pipeline — a dropped AssemblyAI webhook, a function killed
mid-step. Vercel's Hobby plan allows daily crons only; on Hobby, change the
schedule to `0 * * * *` or upgrade to Pro.

**`maxDuration: 300`** on `/api/jobs/run` needs a Pro plan. On Hobby the cap is
60 seconds; the runner will still work because it hands off to a fresh
invocation when it runs low on budget, but long reports take more hops. If you
stay on Hobby, lower the budget in `runUntilBudget()` from 240s to about 45s.

**Failures don't double-charge.** A failed report keeps its `paidAt`, so a retry
re-enters the pipeline without a second Stripe session.

**Refunds** are manual today — issue them in the Stripe dashboard. The report
stays in `failed` with the reason recorded on the row.

---

## Changing the price

`REPORT_PRICE_CENTS` in Vercel. The checkout session builds its line item
dynamically, so there's no Stripe Product or Price object to keep in sync.
