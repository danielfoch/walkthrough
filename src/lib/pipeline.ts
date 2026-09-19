import "server-only";
import { and, asc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { put } from "@vercel/blob";
import { db } from "./db";
import { reports, findings, media, users, clips, type Report, type Clip } from "./db/schema";
import { env } from "./env";
import { transcriber } from "./transcribe";
import { analyzeWalkthrough } from "./analyze";
import { captureBestFrame, enhanceFrame, extractAudio, probeDurationSec } from "./frames";
import { severityRank } from "./domain";
import { generateReportPassword, hashPassword } from "./report-access";
import {
  sendReportFailed,
  sendReportReadyForReview,
  sendReportReadyToClient,
  sendReportReadyToInspector,
} from "./email";

/** Findings photographed per invocation before yielding back to the runner. */
const CAPTURE_BATCH = 6;

export type StepResult = { done: boolean; status: string; note?: string };

async function setStatus(id: string, status: Report["status"], statusMessage?: string) {
  await db
    .update(reports)
    .set({ status, statusMessage: statusMessage ?? null, updatedAt: new Date() })
    .where(eq(reports.id, id));
}

export async function failReport(id: string, reason: string) {
  const [report] = await db
    .update(reports)
    .set({ status: "failed", error: reason, updatedAt: new Date() })
    .where(eq(reports.id, id))
    .returning();

  if (report) {
    const [owner] = await db.select().from(users).where(eq(users.id, report.userId));
    if (owner?.email) {
      await sendReportFailed({
        to: owner.email,
        address: report.propertyAddress,
        reportId: report.id,
        reason,
      }).catch(() => {});
    }
  }
}

/**
 * Advances a report by exactly one step and reports whether more work remains.
 *
 * Each step is written to be safely re-runnable: it derives what is left to do
 * from the rows that exist rather than from a cursor, so a function timeout or
 * a duplicated webhook re-enters the same state and finishes the job instead of
 * duplicating or skipping work.
 */
export async function advance(reportId: string): Promise<StepResult> {
  const [report] = await db.select().from(reports).where(eq(reports.id, reportId));
  if (!report) throw new Error(`Report ${reportId} not found`);

  // Imported inspections are already processed in the caller's harness. Even a
  // stale job or manually changed status must never run paid media/AI jobs.
  if (report.source === "harness") return { done: true, status: report.status, note: "Processed in the connected harness." };

  switch (report.status) {
    case "queued":
      return startTranscription(report);
    case "transcribing":
      return pollTranscription(report);
    case "analyzing":
      return runAnalysis(report);
    case "capturing":
      return captureFrames(report);
    case "review":
    case "ready":
      return { done: true, status: report.status };
    default:
      return { done: true, status: report.status, note: "Nothing to do in this state." };
  }
}

/** Wall-clock budget for demuxing clips in one invocation before yielding. */
const CLIP_AUDIO_BUDGET_MS = 150_000;

/**
 * Per-clip audio demux, then a merge. Each clip's audio is stored as soon as
 * it is cut, so a run that times out on clip 12 of 20 resumes at clip 12.
 */
async function prepareClipAudio(
  report: Report,
  ordered: Clip[],
): Promise<(StepResult & { done: false }) | { done: true; audioUrl: string }> {
  const started = Date.now();
  for (const c of ordered) {
    if (!c.url) throw new Error(`Video ${c.orderIndex + 1} has no uploaded source.`);
    if (c.audioUrl && validDuration(c.durationSec)) continue;
    if (Date.now() - started > CLIP_AUDIO_BUDGET_MS) {
      return { done: false, status: "queued", note: "More clips to demux; continuing next run." };
    }
    await setStatus(report.id, "queued", `Extracting audio from clip ${c.orderIndex + 1} of ${ordered.length}.`);
    // Browser metadata and phone timers are only estimates. The audio must
    // occupy this measured video duration for later clips' photos to line up.
    const durationSec = await probeDurationSec(c.url);
    if (!validDuration(durationSec)) throw new Error(`Could not measure the duration of video ${c.orderIndex + 1}.`);
    const audio = await extractAudio(c.url, { durationSec });
    const blob = await put(`reports/${report.id}/clips/${c.id}.m4a`, audio, {
      access: "public",
      token: env.blobToken,
      contentType: "audio/mp4",
      addRandomSuffix: false,
      allowOverwrite: true,
      multipart: true,
    });
    await db.update(clips).set({ audioUrl: blob.url, durationSec }).where(eq(clips.id, c.id));
  }

  const fresh = await clipTimeline(report.id);
  await setStatus(report.id, "queued", "Joining the clips into one walkthrough.");
  if (fresh.some((c) => !c.audioUrl)) throw new Error("A clip has no prepared audio.");
  const merged = await extractAudio(fresh.map((c) => c.audioUrl!), {
    clipDurationsSec: fresh.map((c) => c.durationSec),
  });
  const blob = await put(`reports/${report.id}/audio.m4a`, merged, {
    access: "public",
    token: env.blobToken,
    contentType: "audio/mp4",
    addRandomSuffix: false,
    allowOverwrite: true,
    multipart: true,
  });
  const totalSec = fresh[fresh.length - 1].endSec;
  await db
    .update(reports)
    .set({ audioUrl: blob.url, audioPathname: blob.pathname, videoDurationSec: totalSec, updatedAt: new Date() })
    .where(eq(reports.id, report.id));
  return { done: true, audioUrl: blob.url };
}

/* ------------------------------------------------------------------ */
/* 1. Transcription                                                    */
/* ------------------------------------------------------------------ */

async function startTranscription(report: Report): Promise<StepResult> {
  const ordered = await uploadedClips(report.id);
  if (!report.videoUrl && !ordered.length) throw new Error("No video attached to this report.");

  let audioUrl = report.audioUrl;

  // Web and phone reports can contain multiple ordered videos. Prepare each clip's audio
  // once (resumable across invocations), then join them into the single
  // track the transcriber and the timestamp math expect.
  if (!audioUrl && ordered.length) {
    const prepared = await prepareClipAudio(report, ordered);
    if (!prepared.done) return prepared;
    audioUrl = prepared.audioUrl;
  }

  // Duration is only needed for display and for clamping timestamps, so a
  // probe failure must not sink the run.
  if (!report.videoDurationSec && !ordered.length && report.videoUrl) {
    const duration = await probeDurationSec(report.videoUrl).catch(() => null);
    if (duration) {
      await db.update(reports).set({ videoDurationSec: duration }).where(eq(reports.id, report.id));
    }
  }

  // Transcribe the audio track, not the video. See the schema note on
  // `audioUrl` for why this is required rather than merely cheaper.
  if (!audioUrl) {
    await setStatus(report.id, "queued", "Extracting audio from your walkthrough.");
    const audio = await extractAudio(report.videoUrl!);
    const blob = await put(`reports/${report.id}/audio.m4a`, audio, {
      access: "public",
      token: env.blobToken,
      contentType: "audio/mp4",
      addRandomSuffix: false,
      allowOverwrite: true,
      multipart: true,
    });
    audioUrl = blob.url;
    await db
      .update(reports)
      .set({ audioUrl, audioPathname: blob.pathname, updatedAt: new Date() })
      .where(eq(reports.id, report.id));
  }

  const webhookUrl = `${env.appUrl}/api/webhooks/assemblyai?secret=${encodeURIComponent(env.jobSecret)}`;
  const externalId = await transcriber.start({ audioUrl, webhookUrl });

  await db
    .update(reports)
    .set({
      transcriptExternalId: externalId,
      transcriptProvider: transcriber.name,
      status: "transcribing",
      statusMessage: "Listening to your walkthrough.",
      updatedAt: new Date(),
    })
    .where(eq(reports.id, report.id));

  // The webhook drives the next step; the runner should stop here.
  return { done: true, status: "transcribing", note: "Awaiting transcription webhook." };
}

/**
 * Webhook-independent path. Called by the webhook once the transcript is ready,
 * and by the cron sweeper if the webhook never arrives.
 */
async function pollTranscription(report: Report): Promise<StepResult> {
  if (!report.transcriptExternalId) throw new Error("No transcription job to poll.");

  const result = await transcriber.fetch(report.transcriptExternalId);

  if (result.status === "error") {
    throw new Error(`Transcription failed: ${result.message}`);
  }
  if (result.status === "processing") {
    // Still running. The webhook will drive the next step; the sweeper will
    // check back if that never arrives. Crucially, not a failure.
    return { done: true, status: "transcribing", note: "Transcription still in progress." };
  }

  const doc = result.doc;
  if (!doc.text.trim()) {
    throw new Error(
      "No speech was detected in this video. The report needs narration describing what you're seeing.",
    );
  }

  await db
    .update(reports)
    .set({
      transcript: doc,
      videoDurationSec: report.videoDurationSec ?? doc.durationSec,
      status: "analyzing",
      statusMessage: "Turning your narration into findings.",
      updatedAt: new Date(),
    })
    .where(eq(reports.id, report.id));

  return { done: false, status: "analyzing" };
}

/* ------------------------------------------------------------------ */
/* 2. Analysis                                                         */
/* ------------------------------------------------------------------ */

async function runAnalysis(report: Report): Promise<StepResult> {
  if (!report.transcript) throw new Error("No transcript to analyse.");

  const result = await analyzeWalkthrough({
    transcript: report.transcript,
    propertyAddress: report.propertyAddress,
    inspectionDate: report.inspectionDate,
    durationSec: report.videoDurationSec,
  });

  // A retry of this step must not append a second set of findings.
  await db.delete(findings).where(eq(findings.reportId, report.id));

  const duration = report.videoDurationSec ?? report.transcript.durationSec ?? null;
  const clamp = (t: number | null | undefined) => {
    if (t == null || !Number.isFinite(t)) return null;
    const max = duration ? Math.max(0, duration - 0.2) : Number.MAX_SAFE_INTEGER;
    return Math.min(Math.max(0, t), max);
  };

  if (result.findings.length) {
    // Model output can be grouped by topic or severity despite the prompt.
    // Persist chronology once here; the inspector can still reorder it later.
    const ordered = result.findings
      .map((f) => ({ finding: f, timestampSec: clamp(f.timestamp_sec) }))
      .sort((a, b) => (a.timestampSec ?? Infinity) - (b.timestampSec ?? Infinity));
    await db.insert(findings).values(
      ordered.map(({ finding: f, timestampSec }, i) => ({
        reportId: report.id,
        orderIndex: i,
        section: f.section,
        title: f.title,
        severity: f.severity as never,
        whatWeFound: f.what_we_found,
        whatItMeans: f.what_it_means,
        whatToDo: f.what_to_do,
        location: f.location,
        costBand: (f.cost_band ?? null) as never,
        timestampSec,
        timestampEndSec: clamp(f.timestamp_end_sec),
        transcriptQuote: f.transcript_quote,
        glossary: f.glossary?.length
          ? f.glossary.map((g) => ({ term: g.term, plainEnglish: g.plain_english }))
          : null,
      })),
    );
  }

  await db
    .update(reports)
    .set({
      analysis: {
        headline: result.headline,
        overview: result.overview,
        conditionSummary: result.condition_summary,
        topPriorities: result.top_priorities,
        positives: result.positives,
        scopeNotes: result.scope_notes,
      },
      status: "capturing",
      statusMessage: `Capturing photos for ${result.findings.length} findings.`,
      updatedAt: new Date(),
    })
    .where(eq(reports.id, report.id));

  return { done: false, status: "capturing" };
}

/* ------------------------------------------------------------------ */
/* 3. Frame capture                                                    */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* Ordered clips: web uploads or phone recordings                      */
/* ------------------------------------------------------------------ */

type TimelineClip = Clip & { startSec: number; endSec: number; durationSec: number; url: string };

function validDuration(value: number | null): value is number {
  return value != null && Number.isFinite(value) && value > 0;
}

async function uploadedClips(reportId: string): Promise<Clip[]> {
  return db
    .select()
    .from(clips)
    .where(and(eq(clips.reportId, reportId), isNotNull(clips.uploadedAt)))
    .orderBy(asc(clips.orderIndex), asc(clips.id));
}

/**
 * Uploaded clips in walkthrough order with cumulative start offsets. Empty for
 * a legacy single-file report. Transcript time runs across the
 * concatenated audio, so a global timestamp maps back through this table.
 */
async function clipTimeline(reportId: string): Promise<TimelineClip[]> {
  const rows = await uploadedClips(reportId);
  // Match ffmpeg's millisecond trim precision. Integer accumulation prevents
  // 1.1 + 2.2 becoming 3.3000000000000003 and choosing the preceding video.
  let elapsedMs = 0;
  return rows.map((c) => {
    if (!c.url) throw new Error(`Video ${c.orderIndex + 1} has no uploaded source.`);
    if (!validDuration(c.durationSec)) throw new Error(`Video ${c.orderIndex + 1} has no measured duration.`);
    const durationMs = Math.round(c.durationSec * 1000);
    if (durationMs <= 0) throw new Error(`Video ${c.orderIndex + 1} has no usable duration.`);
    const startSec = elapsedMs / 1000;
    elapsedMs += durationMs;
    return { ...c, durationSec: durationMs / 1000, url: c.url, startSec, endSec: elapsedMs / 1000 };
  });
}

function locateInClips(timeline: TimelineClip[], globalSec: number): { url: string; localSec: number; startSec: number } {
  const pick = timeline.find((c) => globalSec >= c.startSec && globalSec < c.endSec);
  if (!pick) throw new Error("Finding timestamp is outside the clip timeline.");
  const localSec = Math.max(0, globalSec - pick.startSec);
  const max = Math.max(0, pick.durationSec - 0.5);
  return { url: pick.url, localSec: Math.min(localSec, max), startSec: pick.startSec };
}

async function captureFrames(report: Report): Promise<StepResult> {
  const timeline = await clipTimeline(report.id);
  if (!report.videoUrl && !timeline.length) throw new Error("No video attached to this report.");

  // "Which findings still have no photo" is the whole cursor — restartable by
  // construction, and a partially captured report resumes exactly where it
  // stopped rather than re-cutting frames it already has.
  const pending = await db
    .select({
      id: findings.id,
      timestampSec: findings.timestampSec,
      title: findings.title,
      severity: findings.severity,
    })
    .from(findings)
    .leftJoin(media, eq(media.findingId, findings.id))
    .where(and(eq(findings.reportId, report.id), isNull(media.id)))
    .orderBy(asc(findings.orderIndex))
    .limit(CAPTURE_BATCH);

  for (const f of pending) {
    if (f.timestampSec == null) {
      // Nothing to seek to. Write a placeholder row so the finding is not
      // retried forever; the card simply renders without a photo.
      await db.insert(media).values({
        reportId: report.id,
        findingId: f.id,
        type: "image",
        url: "",
        source: "frame",
        caption: null,
      });
      continue;
    }

    try {
      const src = timeline.length ? locateInClips(timeline, f.timestampSec) : { url: report.videoUrl!, localSec: f.timestampSec, startSec: 0 };
      const frame = await captureBestFrame(src.url, src.localSec);
      if (!frame) throw new Error("no frame decoded");

      const enhanced = await enhanceFrame(frame.buffer);
      const base = `reports/${report.id}/findings/${f.id}`;

      const [full, thumb] = await Promise.all([
        put(`${base}.jpg`, enhanced.full, {
          access: "public",
          token: env.blobToken,
          contentType: "image/jpeg",
          addRandomSuffix: false,
          allowOverwrite: true,
        }),
        put(`${base}-thumb.jpg`, enhanced.thumb, {
          access: "public",
          token: env.blobToken,
          contentType: "image/jpeg",
          addRandomSuffix: false,
          allowOverwrite: true,
        }),
      ]);

      await db.insert(media).values({
        reportId: report.id,
        findingId: f.id,
        type: "image",
        url: full.url,
        pathname: full.pathname,
        posterUrl: thumb.url,
        width: enhanced.width,
        height: enhanced.height,
        timestampSec: src.startSec + frame.timestampSec,
        source: "frame",
      });
    } catch {
      // One unreadable moment in the video must not cost the client the other
      // 30 findings, so record the miss and move on.
      await db.insert(media).values({
        reportId: report.id,
        findingId: f.id,
        type: "image",
        url: "",
        source: "frame",
      });
    }
  }

  const [{ remaining }] = await db
    .select({ remaining: sql<number>`count(*)::int` })
    .from(findings)
    .leftJoin(media, eq(media.findingId, findings.id))
    .where(and(eq(findings.reportId, report.id), isNull(media.id)));

  if (remaining > 0) {
    return { done: false, status: "capturing", note: `${remaining} findings left to photograph.` };
  }

  await finishProcessing(report.id);
  return { done: true, status: "review" };
}

/* ------------------------------------------------------------------ */
/* 4. Hand off for review                                              */
/* ------------------------------------------------------------------ */

/**
 * Processing is done; the inspector takes over. Nothing reaches the client
 * from here — the password is minted so the preview works, but the report only
 * becomes visible at /r/<slug> when the inspector publishes it.
 */
async function finishProcessing(reportId: string) {
  const [report] = await db.select().from(reports).where(eq(reports.id, reportId));
  if (!report) return;

  // Cover image: the photo attached to the most serious finding, which is what
  // the client should see first.
  const rows = await db
    .select({ url: media.url, severity: findings.severity, order: findings.orderIndex })
    .from(media)
    .innerJoin(findings, eq(media.findingId, findings.id))
    .where(eq(media.reportId, reportId));

  const cover =
    rows
      .filter((r) => r.url)
      .sort((a, b) => severityRank(a.severity) - severityRank(b.severity) || a.order - b.order)[0]?.url ??
    null;

  const password = report.passwordHint ?? generateReportPassword();
  const passwordHash = report.passwordHash ?? (await hashPassword(password));

  const [{ findingCount }] = await db
    .select({ findingCount: sql<number>`count(*)::int` })
    .from(findings)
    .where(eq(findings.reportId, reportId));

  await db
    .update(reports)
    .set({
      status: "review",
      statusMessage: null,
      coverImageUrl: cover,
      passwordHash,
      passwordHint: password,
      updatedAt: new Date(),
    })
    .where(eq(reports.id, reportId));

  const [owner] = await db.select().from(users).where(eq(users.id, report.userId));
  if (owner?.email) {
    await sendReportReadyForReview({
      to: owner.email,
      address: report.propertyAddress,
      reportId: report.id,
      findingCount,
    }).catch(() => {});
  }
}

/* ------------------------------------------------------------------ */
/* 5. Publish                                                          */
/* ------------------------------------------------------------------ */

/** Called from the dashboard once the inspector has approved the findings. */
export async function publishReport(reportId: string) {
  const [report] = await db.select().from(reports).where(eq(reports.id, reportId));
  if (!report) throw new Error("Report not found.");
  if (report.status !== "review" && report.status !== "ready") {
    throw new Error("This report isn't ready to publish yet.");
  }
  if (!report.passwordHash || !report.passwordHint) {
    throw new Error("This report has no client password. Retry processing.");
  }

  const firstPublish = !report.publishedAt;

  await db
    .update(reports)
    .set({ status: "ready", publishedAt: report.publishedAt ?? new Date(), updatedAt: new Date() })
    .where(eq(reports.id, reportId));

  const [owner] = await db.select().from(users).where(eq(users.id, report.userId));
  const inspectorName = owner?.companyName || owner?.name || "your inspector";

  if (owner?.email) {
    await sendReportReadyToInspector({
      to: owner.email,
      address: report.propertyAddress,
      reportId: report.id,
      slug: report.slug,
      password: report.passwordHint,
    }).catch(() => {});
  }

  // The client is only emailed on the first publish, so re-publishing after an
  // edit never re-notifies them.
  if (report.clientEmail && firstPublish) {
    await sendReportReadyToClient({
      to: report.clientEmail,
      clientName: report.clientName,
      address: report.propertyAddress,
      slug: report.slug,
      password: report.passwordHint,
      inspectorName,
    }).catch(() => {});
  }
}

/* ------------------------------------------------------------------ */
/* Runner entry point                                                  */
/* ------------------------------------------------------------------ */

/** Fire-and-forget trigger for the job runner. */
export async function enqueue(reportId: string) {
  const url = `${env.appUrl}/api/jobs/run`;
  await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-job-secret": env.jobSecret },
    body: JSON.stringify({ reportId }),
  }).catch(() => {});
}

/**
 * Drives `advance` until the report is done or the invocation runs out of
 * budget, then hands off to a fresh invocation so long reports are not capped
 * by a single function's wall clock.
 */
export async function runUntilBudget(reportId: string, budgetMs = 240_000) {
  const started = Date.now();
  let steps = 0;

  while (Date.now() - started < budgetMs) {
    const result = await advance(reportId);
    steps++;
    if (result.done) return { steps, status: result.status, handedOff: false };
    // Leave room for one more full step before the platform timeout.
    if (Date.now() - started > budgetMs - 45_000) break;
  }

  await enqueue(reportId);
  return { steps, status: "continuing", handedOff: true };
}
