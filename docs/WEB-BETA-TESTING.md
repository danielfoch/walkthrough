# Walkthrough web beta: test from sign-in to client report

The beta runs in Safari on an iPhone. The phone uploads a recorded MP4/MOV video
through the website. Expo and an Apple Developer membership are not required.

## Confirmed blocker — September 11, 2026

The public homepage and `/api/checklist` respond with HTTP 200. `/signin`,
`/api/auth/providers`, and the dashboard respond with HTTP 500. Vercel's runtime
logs for the public production domain identify the cause:

```text
Error: Missing required environment variable: DATABASE_URL
```

The project has a connected `walkthrough-media` Blob store, but no connected
database. The environment settings list `DATABASE_URL` and the other service
keys; the presence of a name does not prove a nonempty value reaches a deployment.
The intended database must be identified before connecting it or running migrations.

The fix branch adds a build check that rejects a Vercel deployment without a
database URL. This prevents another apparently successful deployment with the
same missing setting; it does not configure the live database or prove sign-in.

## Restore sign-in

1. Connect the database intended for Walkthrough and supply its connection string
   as `DATABASE_URL` in the target Vercel environment. Do not reuse another app's
   database just because it is listed in the same team.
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
| Production sign-in and dashboard | Blocked: missing effective `DATABASE_URL` |
| Deployment check regression tests | Passed: 7 tests |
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
