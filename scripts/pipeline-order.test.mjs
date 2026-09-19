import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { getTableConfig, PgDialect } from "drizzle-orm/pg-core";
import { asc, eq } from "drizzle-orm";
import { loadSource } from "./helpers/load-source.mjs";

const schema = loadSource("src/lib/db/schema.ts");
const domain = loadSource("src/lib/domain.ts");
const client = new PGlite();
const db = drizzle(client, { schema });
const { users, reports, findings, media, clips } = schema;
const dialect = new PgDialect();
for (const table of [users, reports, findings, media, clips]) {
  const { name, columns } = getTableConfig(table);
  await client.exec(`CREATE TABLE "${name}" (${columns.map(c =>
    `"${c.name}" ${c.getSQLType()}${c.primary ? " PRIMARY KEY" : ""}${c.notNull ? " NOT NULL" : ""}${c.default === undefined ? "" : ` DEFAULT ${typeof c.default === "object" ? dialect.sqlToQuery(c.default).sql : typeof c.default === "string" ? `'${c.default}'` : c.default}`}`
  ).join(", ")})`);
}

let analysis;
let measured;
let requestedAudio;
let requestedFrames;
let transcribed;
let blobs;
const pipeline = loadSource("src/lib/pipeline.ts", {
  "server-only": {}, "./db": { db }, "./db/schema": schema, "./domain": domain,
  "./env": { env: { blobToken: "test", appUrl: "https://walkthrough.test", jobSecret: "test" } },
  "./analyze": { analyzeWalkthrough: async () => analysis },
  "./frames": {
    probeDurationSec: async url => measured.get(url) ?? null,
    extractAudio: async (url, options) => {
      requestedAudio.push({ url, options });
      return Buffer.from(JSON.stringify({ url, options }));
    },
    captureBestFrame: async (url, timestampSec) => {
      requestedFrames.push({ url, timestampSec });
      return { buffer: Buffer.from(`${url}@${timestampSec}`), width: 640, height: 480, timestampSec, sharpness: 100 };
    },
    enhanceFrame: async buffer => ({ full: buffer, thumb: buffer, width: 640, height: 480 }),
  },
  "@vercel/blob": { put: async (pathname, buffer) => {
    const url = `https://storage.test/${pathname}`;
    blobs.set(url, buffer.toString());
    return { pathname, url };
  } },
  "./transcribe": { transcriber: { name: "test", start: async ({ audioUrl }) => {
    transcribed.push(audioUrl);
    return "transcript-job";
  } } },
  "./report-access": { generateReportPassword: () => "test-password", hashPassword: async () => "test-hash" },
  "./email": { sendReportReadyForReview: async () => {} },
});

const finding = (title, timestamp_sec) => ({
  title, timestamp_sec, timestamp_end_sec: null, section: "other", severity: "note",
  what_we_found: title, what_it_means: "Condition", what_to_do: "Monitor", location: null,
  cost_band: null, transcript_quote: title, glossary: [],
});

async function reset(status = "analyzing", source = "web") {
  for (const table of [media, findings, clips, reports, users]) await db.delete(table);
  measured = new Map([["https://video.test/b.mov", 10], ["https://video.test/a.mp4", 20]]);
  requestedAudio = []; requestedFrames = []; transcribed = []; blobs = new Map();
  analysis = {
    headline: "Inspection", overview: "Overview", condition_summary: "Condition",
    top_priorities: [], positives: [], scope_notes: null,
    findings: [finding("A later", 12), finding("B first", 2), finding("A boundary", 10), finding("B same time", 2)],
  };
  await db.insert(reports).values({
    id: "report", userId: "owner", slug: "report", propertyAddress: "Test", status, source,
    videoDurationSec: 30, transcript: { text: "Inspection narration", durationSec: 30, utterances: [] },
  });
}

async function addClips(overrides = {}) {
  // Insert A first: upload completion and database insertion order must not determine the report order.
  await db.insert(clips).values([
    { id: "a", orderIndex: 1, stepLabel: "Video A", url: "https://video.test/a.mp4", durationSec: 20 },
    { id: "b", orderIndex: 0, stepLabel: "Video B", url: "https://video.test/b.mov", durationSec: 10 },
  ].map(c => ({ ...c, reportId: "report", pathname: `clips/${c.id}`, uploadedAt: new Date(), ...overrides })));
}

test("generation persists B then A despite shuffled model output and attaches each photo to its original clip", async () => {
  await reset(); await addClips();
  assert.equal((await pipeline.advance("report")).status, "capturing");
  const generated = await db.select().from(findings).orderBy(asc(findings.orderIndex));
  assert.deepEqual(generated.map(f => [f.title, f.orderIndex]), [
    ["B first", 0], ["B same time", 1], ["A boundary", 2], ["A later", 3],
  ]);
  assert.equal((await pipeline.advance("report")).status, "review");
  assert.deepEqual(requestedFrames, [
    { url: "https://video.test/b.mov", timestampSec: 2 },
    { url: "https://video.test/b.mov", timestampSec: 2 },
    { url: "https://video.test/a.mp4", timestampSec: 0 },
    { url: "https://video.test/a.mp4", timestampSec: 2 },
  ]);
  const photos = await db.select({ title: findings.title, timestamp: media.timestampSec, url: media.url })
    .from(findings).innerJoin(media, eq(media.findingId, findings.id)).orderBy(asc(findings.orderIndex));
  assert.deepEqual(photos.map(p => [p.title, p.timestamp, blobs.get(p.url)]), [
    ["B first", 2, "https://video.test/b.mov@2"],
    ["B same time", 2, "https://video.test/b.mov@2"],
    ["A boundary", 10, "https://video.test/a.mp4@0"],
    ["A later", 12, "https://video.test/a.mp4@2"],
  ]);
});

test("new web clips are measured on the server and their audio is joined in the selected order", async () => {
  await reset("queued"); await addClips({ durationSec: null });
  await pipeline.advance("report");
  const prepared = await db.select().from(clips).orderBy(asc(clips.orderIndex));
  assert.deepEqual(prepared.map(c => [c.id, c.durationSec]), [["b", 10], ["a", 20]]);
  assert.deepEqual(requestedAudio, [
    { url: "https://video.test/b.mov", options: { durationSec: 10 } },
    { url: "https://video.test/a.mp4", options: { durationSec: 20 } },
    { url: ["https://storage.test/reports/report/clips/b.m4a", "https://storage.test/reports/report/clips/a.m4a"], options: { clipDurationsSec: [10, 20] } },
  ]);
  const [report] = await db.select().from(reports);
  assert.equal(report.videoDurationSec, 30);
  assert.equal(report.status, "transcribing");
  assert.deepEqual(transcribed, [report.audioUrl]);
});

test("mobile recording timers cannot override measured clip durations", async () => {
  await reset("queued", "app"); await addClips({ durationSec: 999 });
  await pipeline.advance("report");
  assert.deepEqual((await db.select().from(clips).orderBy(asc(clips.orderIndex))).map(c => c.durationSec), [10, 20]);
  assert.equal((await db.select().from(reports))[0].videoDurationSec, 30);
});

test("an unreadable clip duration stops transcription instead of collapsing its place in the timeline", async () => {
  await reset("queued"); await addClips({ durationSec: null });
  measured.delete("https://video.test/b.mov");
  await assert.rejects(pipeline.advance("report"), /duration/i);
  assert.deepEqual(transcribed, []);
  assert.deepEqual(await db.select().from(media), []);
});

test("a cached clip missing its duration is prepared before the report can resume transcription", async () => {
  await reset("queued"); await addClips({ durationSec: null, audioUrl: "https://storage.test/old-audio.m4a" });
  await pipeline.advance("report");
  assert.deepEqual((await db.select().from(clips).orderBy(asc(clips.orderIndex))).map(c => c.durationSec), [10, 20]);
  assert.equal((await db.select().from(reports))[0].videoDurationSec, 30);
});

test("frame capture refuses an incomplete clip timeline before assigning photos", async () => {
  await reset(); await addClips({ durationSec: null });
  await pipeline.advance("report");
  await assert.rejects(pipeline.advance("report"), /duration/i);
  assert.deepEqual(requestedFrames, []);
  assert.deepEqual(await db.select().from(media), []);
});

test("legacy single-video reports still generate chronological findings and capture from the original video", async () => {
  await reset();
  await db.update(reports).set({ videoUrl: "https://video.test/legacy.mp4" }).where(eq(reports.id, "report"));
  await pipeline.advance("report"); await pipeline.advance("report");
  assert.deepEqual(requestedFrames, [2, 2, 10, 12].map(timestampSec => ({ url: "https://video.test/legacy.mp4", timestampSec })));
  assert.equal((await db.select().from(reports))[0].status, "review");
});

test("adding fractional durations cannot select the preceding video at an exact clip boundary", async () => {
  await reset(); await addClips();
  await db.update(clips).set({ durationSec: 1.1 }).where(eq(clips.id, "b"));
  await db.update(clips).set({ durationSec: 2.2 }).where(eq(clips.id, "a"));
  await db.insert(clips).values({ id: "c", reportId: "report", orderIndex: 2, pathname: "clips/c", url: "https://video.test/c.mp4", durationSec: 10, uploadedAt: new Date() });
  analysis.findings = [finding("First moment in C", 3.3)];
  await pipeline.advance("report"); await pipeline.advance("report");
  assert.deepEqual(requestedFrames, [{ url: "https://video.test/c.mp4", timestampSec: 0 }]);
});

test("harness inspections never enter hosted processing even if a stale job sets a pipeline state", async () => {
  for (const status of ["queued", "transcribing", "analyzing", "capturing"]) {
    await reset(status, "harness");
    const result = await pipeline.advance("report");
    assert.equal(result.done, true);
    assert.equal(result.status, status);
    assert.deepEqual(requestedAudio, []);
    assert.deepEqual(requestedFrames, []);
    assert.deepEqual(transcribed, []);
    assert.deepEqual(await db.select().from(findings), []);
    assert.equal(blobs.size, 0);
  }
});

test.after(() => client.close());
