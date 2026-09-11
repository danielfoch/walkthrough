# Walkthrough web beta: test from sign-in to client report

The beta runs in Safari on an iPhone. The phone uploads a recorded MP4/MOV video
through the website. Expo and an Apple Developer membership are not required.

## Configuration status — September 11, 2026

The original public deployment served the homepage and `/api/checklist`, but
`/signin`, `/api/auth/providers`, and the dashboard returned HTTP 500. Vercel's
runtime logs identified the cause:

```text
Error: Missing required environment variable: DATABASE_URL
```

The owner confirmed that Walkthrough needed a new database. A dedicated Neon
database, `walkthrough-db` (`summer-field-14465445`), has now been created on the
Free plan in Washington, D.C. (`iad1`) and connected to Production and Preview.
The unusable `DATABASE_URL` setting was replaced by the Neon integration's
connection settings. Automatic database branching was enabled for Preview.
The existing `walkthrough-media` Blob store remains connected.

Preview deployment `GcGHsmaKGJUUUQ3sZ864LJann58j`, at commit `2af9f6c`, completed
successfully after the connection. Its build logs confirm
`migrate: schema is up to date (1165 ms).` The sign-in form rendered in a browser
signed in to Vercel. Anonymous requests to this preview are redirected to Vercel
authentication; it is not yet a public beta URL.

Production was redeployed from its existing `main` commit `bd5784f` as
`21g5pP1sdpuYYjAymojdwBEabvxd` to pick up the new database configuration. No
branch merge was performed. At `https://walkthrough-plum-mu.vercel.app`, anonymous
checks now return HTTP 200 for `/signin` and `/api/auth/providers`, and HTTP 307
from `/dashboard` to `/signin`. The longer production alias
`https://walkthrough-danielfoch-8525s-projects.vercel.app/signin` also returns 200.

The owner replaced Walkthrough's Resend API key using the existing
`craftingclouds` workspace, which has a verified `craftingclouds.com` domain.
The next sign-in attempt reached Resend but failed with HTTP 403:
`The example.com domain is not verified.` Walkthrough's `EMAIL_FROM` was then
updated to `Walkthrough <walkthrough@craftingclouds.com>` for Production and
Preview. No other project's settings or Resend keys were changed.

Production deployment `4RJc7CerPMZUGDaHQ6fXs7gDGkGM`, still using the existing
`main` commit `bd5784f`, reached Ready after that sender change. A sign-in
submission to the owner's address then reached the "Check your email" page
successfully. Inbox delivery, opening the link, authenticated access on iPhone,
and report notifications remain to be verified. Existing Preview deployments
need a new deployment to use the updated sender. The application code uses
Auth.js with Resend; the presence of Clerk in the integration list does not
mean it is used by Walkthrough.

The fix branch adds a build check that rejects a Vercel deployment without a
database URL. This prevents another apparently successful deployment with the
same missing setting. The initial preview failed with that check before the
database was connected. A successful build and a rendered form do not prove
that email delivery or authenticated access works.

The owner's subsequent browser run successfully signed in and uploaded a video.
At 15:54:57.996 and 15:55:47.135 EDT, checkout returned HTTP 400 before the Blob
completion callbacks arrived (255 ms and 221 ms later, respectively). The fix
branch now waits up to 14 seconds for the owned report's video record before
starting checkout. A timeout permits retry, and the form keeps the completed
upload/report ID so retries do not create another report or upload the video again.
Regression coverage includes a delayed callback, timeout, ownership filtering,
unauthenticated requests, and already-paid reports. All 17 tests and the local
production build passed. The production system check currently reports empty
Stripe, AssemblyAI, and Anthropic credentials; payment and generation tests still
need those project-specific settings.

## Restore sign-in

1. Database provisioning is complete: use the connected `walkthrough-db` resource
   and its injected `DATABASE_URL`. Do not reuse another app's database just
   because it is listed in the same team.
2. Confirm `AUTH_SECRET`, `RESEND_API_KEY`, and `EMAIL_FROM` have actual values.
   The sender domain must be verified in the intended Resend account. Avoid
   changing an existing working `AUTH_SECRET`, which can invalidate sessions.
3. Create a new deployment. Environment edits do not change existing deployments.
   Confirm migration success in the build logs, then verify `/signin` and
   `/api/auth/providers` return HTTP 200. The latter should list `resend`.
4. In a private browser session, confirm `/dashboard` redirects to `/signin`.
   Enter a tester-controlled email address, open the emailed link on the iPhone,
   and confirm the dashboard opens. Sign out and confirm access is gated again.
5. Confirm a reused sign-in link does not create another authenticated session.
   Request a fresh link to continue testing.

Sensitive environment variables are available to Vercel builds and functions;
their values cannot be read back through normal management interfaces. See
[Vercel environment variables](https://vercel.com/docs/environment-variables)
and [sensitive variables](https://vercel.com/docs/environment-variables/sensitive-environment-variables).

## Prepare the report test

- Use the agreed beta database and storage. Use Stripe **test** credentials and
  its matching test webhook signing secret.
- For a preview deployment, set `NEXT_PUBLIC_APP_URL` to its stable, reachable
  HTTPS beta origin. The current fallback can otherwise use the production origin
  for report links and callbacks.
- Confirm AssemblyAI, Anthropic, Blob, Resend, and the internal job secrets are
  configured for that environment. See the root `SETUP.md` and `.env.example`.
- Open `/dashboard/system` after signing in. Record the checks; a listed secret
  or a successful build does not prove that an external service works.
- Confirm the Stripe webhook targets this beta's `/api/webhooks/stripe`, and
  the transcription callback can reach this beta's `/api/webhooks/assemblyai`.
  A preview protected by Vercel authentication can block these callbacks.
- Use a short, non-sensitive test recording and tester-controlled recipient
  addresses. Do not use a customer's inspection for the first test.

## iPhone acceptance run

| Step | Action | Evidence to record |
| --- | --- | --- |
| 1 | Open the beta in Safari, sign in with an emailed link. | Dashboard opens on the phone. |
| 2 | Record a 30–60 second narrated video using the Camera app. Describe two visible conditions. | Video plays with audible narration in Photos. |
| 3 | Open `/dashboard/new`, enter test property details, choose the video from Photos. | Filename appears and the form fits the phone screen. |
| 4 | Continue to payment; keep Safari in the foreground until upload completes. | Upload reaches completion and the correct Stripe test checkout opens. |
| 5 | Complete Stripe test checkout with `4242 4242 4242 4242`, a future expiry, and a three-digit CVC. | Test checkout completes; report ID and payment recorded. |
| 6 | Watch the report status advance to review. | Webhook delivery, transcription, analysis, and frame extraction complete. |
| 7 | Compare findings and images against the two narrated conditions. | Record any missing, incorrect, or duplicated finding. |
| 8 | Edit a finding, reload, and open the client preview. | Edit persists and the preview reflects it. |
| 9 | Publish explicitly to the tester-controlled recipient when testing email delivery. | Recipient receives the report link and password. |
| 10 | Open the client link in a private Safari tab. | Password gate appears; wrong password fails; correct password opens the report. |
| 11 | Open a different inspector's report while signed in as a second tester. | Access is denied and no other inspector's report data is shown. |
| 12 | Reload the published report and dashboard; sign out. | Saved state remains correct and dashboard access is gated. |

Stripe test-card instructions: [Stripe testing](https://docs.stripe.com/testing).
If checkout is in live mode, stop and correct the beta configuration before paying.

## Results

| Check | Status |
| --- | --- |
| Public homepage and checklist response | Passed on September 11, 2026 |
| Production sign-in and provider routes | HTTP 200 after configuration redeployment |
| Signed-out production dashboard | HTTP 307 to `/signin` |
| Dedicated Neon Free database | Created and connected to Production and Preview |
| Preview migrations and deployment | Passed at `2af9f6c`, deployment `GcGHsmaKGJUUUQ3sZ864LJann58j` |
| Preview sign-in form | Rendered; preview requires Vercel authentication |
| Resend email configuration | Owner replaced the key; sender updated to the verified `craftingclouds.com` domain |
| Production sign-in email request | Passed on deployment `4RJc7CerPMZUGDaHQ6fXs7gDGkGM`; reached "Check your email" |
| Deployment and upload/checkout regression tests | Passed: 17 tests |
| Web TypeScript check | Passed |
| Local production build | Passed without database; this verifies compilation only |
| Real email sign-in on iPhone | Not run |
| Upload, test checkout, and report generation | Not run |
| Report editing, publishing, and client access | Not run |

For each run, record the deployment URL, commit, iOS/Safari version, report ID,
start time, failing step, visible error, and matching runtime log. Never include
API keys, database passwords, sign-in links, or session tokens in a test record.

Run the local build check and regression tests with a supported Node version:

```sh
pnpm test
pnpm typecheck
pnpm build
```

The existing migration entry point is TypeScript. Node 22.15 needs
`NODE_OPTIONS=--experimental-strip-types` for `pnpm build`; the verification
run used that option. A database-free local build does not exercise login or
report generation.
