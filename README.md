# Walkthrough

Home inspection reports generated from a narrated video walkthrough.

An inspector records a video on their phone, narrating what they see. They upload
it, pay per report, and the pipeline transcribes the narration, extracts each
called-out issue as a structured finding, grabs and enhances a photograph from
the footage for each one, and publishes a password-protected interactive report
for the client.

## How it works

```
  Inspector's phone
        │  narrated walkthrough video
        ▼
  Browser ──────────────► Vercel Blob          (direct client upload; the video
        │                                       never passes through a function)
        ▼
  Stripe Checkout                              (paid before any compute is spent)
        │
        ▼
  ┌─────────────────────────────────────────┐
  │  Pipeline — a resumable state machine   │
  │                                         │
  │  queued      → submit to AssemblyAI     │
  │  transcribing→ webhook returns words    │
  │                with timestamps          │
  │  analyzing   → Claude turns narration   │
  │                into structured findings │
  │  capturing   → ffmpeg seeks to each     │
  │                finding's timestamp,     │
  │                picks the sharpest frame,│
  │                sharp enhances it        │
  │  review      → inspector edits findings │
  │                in the dashboard         │
  │  ready       → inspector publishes;     │
  │                client is emailed        │
  └─────────────────────────────────────────┘
        │
        ▼
  /r/<slug>  — password-protected client report
```

### Design decisions worth knowing

**The video never touches a serverless function.** Uploads go straight from the
browser to Vercel Blob via a signed token (`/api/blob/report-video`), because function
request bodies cap at 4.5 MB and walkthrough videos are measured in gigabytes.
New Report accepts up to 10 videos and 3,000,000,000 bytes total. The server
reserves the complete batch before upload, verifies each stored file, and saves
the inspector's video order in `clip.order_index`. Once every file is confirmed,
payment is available from the dashboard; the upload screen also allows reordering
before continuing. Source videos and intermediate audio have no expiry or
automatic deletion policy and remain stored indefinitely.

**Client recipients are set in New Report.** The optional Client emails field
accepts comma-separated addresses. Both creation APIs validate every address,
trim whitespace, and remove duplicates; publishing sends to the normalized list.

**Frames are cut over HTTP range requests.** `ffmpeg -ss <t> -i <blob-url>` seeks
into the remote file and pulls a couple hundred KB rather than downloading the
whole video. This is the single reason frame extraction fits in a function.

**The sharpest nearby frame wins.** An inspector narrating while walking produces
a lot of motion blur, and the frame at the exact moment a word is spoken is often
the worst one around it. For each finding the pipeline decodes a ~2 second burst,
scores each candidate by Laplacian variance, and keeps the crispest.

**Every step is resumable.** The pipeline derives remaining work from the rows
that exist ("which findings have no photo yet") rather than from a cursor, so a
function timeout, a retried webhook, or a duplicate delivery re-enters the same
state and finishes the job instead of duplicating or skipping work. A cron
sweeper re-queues anything stalled for more than ten minutes.

**Nothing reaches the client unedited.** The pipeline stops at `review`. The
inspector reads the findings in the dashboard, rewrites or deletes what the
model got wrong, adds anything it missed, previews the client view, and then
publishes — which is the only thing that emails the client. Edits after
publishing show up live; the client is never re-notified.

**Audio is extracted before transcription.** Ordered videos are normalized to
mono audio, padded with silence to their measured video duration, and joined in
the saved order. Finding timestamps then map back to the correct source video.
Legacy single-video reports retain the fast AAC stream-copy path.

**Video is wired but not enabled.** `media.type` is already `'image' | 'video_clip'`
and the report UI branches on it. `captureClip()` in `src/lib/frames.ts` is the
encoder waiting to be turned on — same seek strategy, same storage path,
different output codec. Adding clips needs no schema change.

## Layout

```
src/
  app/
    page.tsx                    marketing landing
    signin/                     magic-link sign-in
    dashboard/                  inspector: list, upload, status, edit, publish, share
    r/[slug]/                   client: password gate + report
    dashboard/system/           live pass/fail for every dependency
    dev/preview/                design harness (fixtures, dev-only); /editor for the editor
    api/
      blob/upload/              signs direct-to-blob uploads
      reports/[id]/checkout/    creates the Stripe session
      jobs/run/                 pipeline runner (maxDuration 300)
      jobs/sweep/               cron safety net for stalled reports
      webhooks/stripe/          payment → queue the job
      webhooks/assemblyai/      transcript ready → resume the pipeline
  instrumentation.ts            runs pending migrations on server start
scripts/
  migrate.ts                    build-time migrations
  set-secrets.sh                enter credentials into Vercel from your terminal
  lib/
    pipeline.ts                 the state machine
    diagnostics.ts              the checks behind /dashboard/system
    transcribe.ts               provider adapter (AssemblyAI today)
    analyze.ts                  Claude → structured findings
    frames.ts                   ffmpeg capture + sharp enhancement
    domain.ts                   sections, severities, formatting
  components/report/            the client-facing report
```

## Local development

```bash
pnpm install
cp .env.example .env      # fill in the values
pnpm db:push              # create the schema locally (deploys migrate themselves)
pnpm dev
```

`/dev/preview` renders the client report against fixtures, so the design can be
worked on without generating a real report. It 404s in production.

Stripe webhooks locally:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

AssemblyAI's callback needs a public URL. Point `NEXT_PUBLIC_APP_URL` at an
ngrok/tunnel origin when testing the full pipeline locally, or let the cron
sweeper pick the job up by polling instead.

## Swapping the transcription provider

`src/lib/transcribe.ts` defines a `TranscriptionProvider` interface with two
methods. Write a second implementation, change the export at the bottom of the
file, and nothing else moves.

## Deployment

See `SETUP.md`.
