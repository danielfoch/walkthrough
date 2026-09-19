import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import { loadSource } from "./helpers/load-source.mjs";

const schema = loadSource("src/lib/db/schema.ts");
const domain = loadSource("src/lib/domain.ts");
const contracts = loadSource("src/lib/harness/contracts.ts", { "../db/schema": schema, "../domain": domain });
const errors = loadSource("src/lib/harness/errors.ts");
const client = new PGlite();
for (const file of readdirSync(new URL("../drizzle/", import.meta.url)).filter(f => f.endsWith(".sql")).sort())
  await client.exec(readFileSync(new URL(`../drizzle/${file}`, import.meta.url), "utf8"));
const db = drizzle(client, { schema });
const blobs = new Map();
let blobWrites = 0;
let failAfterPut = false;
const artifacts = loadSource("src/lib/harness/artifacts.ts", {
  "server-only": {}, "./http": errors,
  "@vercel/blob": {
    put: async (path, bytes, options) => {
      assert.equal(options.access, "private"); assert.equal(options.allowOverwrite, false); assert.equal(options.addRandomSuffix, false);
      assert.equal(options.token, "test-private-store");
      if (blobs.has(path)) throw new Error("Already exists");
      blobs.set(path, { bytes: Buffer.from(bytes), contentType: options.contentType }); blobWrites++;
      if (failAfterPut) throw new Error("Lost upload response");
    },
    get: async path => {
      const blob = blobs.get(path); if (!blob) return null;
      return { statusCode: 200, blob: { size: blob.bytes.length, contentType: blob.contentType }, stream: new ReadableStream({ start(c) { c.enqueue(blob.bytes); c.close(); } }) };
    },
  },
});
const service = loadSource("src/lib/harness/service.ts", {
  "server-only": {}, "../db": { db, ...schema }, "../env": { env: { appUrl: "https://walkthrough.example" } },
  "../report-access": { hashPassword: async plain => `bcrypt-test:${plain}` }, "./http": errors,
  "./contracts": contracts, "./artifacts": artifacts,
});
const principal = { userId: "owner", keyId: "key-one", termsVersion: "terms-v1", termsAcceptedAt: new Date("2026-09-18T00:00:00Z") };
const other = { ...principal, userId: "other", keyId: "other-key" };
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.from([0, 0, 0, 13]), Buffer.from("IHDR"), Buffer.alloc(8)]);
const pdf = Buffer.from("%PDF-1.7\nexample harness rendering\n%%EOF\n");
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const asset = (key, bytes, kind, contentType) => ({ key, kind, contentType, byteLength: bytes.length, sha256: sha(bytes) });
const intake = (idempotencyKey = "intake-001", includeAssets = true) => ({
  idempotencyKey, property: { address: "123 Test Street", inspectionDate: "2026-09-18" },
  harness: { name: "Test harness", model: "Test model", sourceSha256: "a".repeat(64), durationSec: 30 },
  artifacts: includeAssets ? [asset("photo", png, "image", "image/png"), asset("report", pdf, "pdf", "application/pdf")] : [],
});
const result = (includeAssets = true) => ({
  processing: { transcription: "harness", analysis: "harness", screenshots: "harness", rendering: "harness" },
  transcript: { text: "Loose handrail by the front stairs.", durationSec: 30, utterances: [{ start: 2, end: 5, text: "Loose handrail by the front stairs." }] },
  analysis: { headline: "Home walkthrough", overview: "Review the handrail.", conditionSummary: "One safety concern.", topPriorities: ["Secure the handrail"], positives: [], scopeNotes: "Visual observations only." },
  findings: [{ key: "handrail", section: "safety", title: "Loose handrail", severity: "safety", whatWeFound: "Loose handrail", whatItMeans: "Fall risk", whatToDo: "Secure it", timestampSec: 2, timestampEndSec: 5, artifactKeys: includeAssets ? ["photo"] : [] }],
  ...(includeAssets ? { coverArtifactKey: "photo", renderedArtifactKey: "report" } : {}),
});
async function reset() {
  await db.delete(schema.users);
  await db.insert(schema.users).values([{ id: "owner" }, { id: "other" }]);
  blobs.clear(); blobWrites = 0; failAfterPut = false;
  process.env.HARNESS_BLOB_READ_WRITE_TOKEN = "test-private-store";
}
async function uploaded() {
  const created = await service.createInspection(principal, intake());
  await service.uploadArtifact(principal, created.id, "photo", png, "image/png");
  await service.uploadArtifact(principal, created.id, "report", pdf, "application/pdf");
  return created;
}
const expectError = (operation, code) => assert.rejects(operation, error => error.code === code);

test("complete harness lifecycle stays draft until complete and publishes only on explicit approval", async () => {
  await reset();
  const created = await service.createInspection(principal, intake());
  assert.equal(created.status, "draft"); assert.equal(created.password, null); assert.equal(created.shareUrl, null);
  let [report] = await db.select().from(schema.reports);
  assert.equal(report.source, "harness"); assert.equal(report.transcriptProvider, "harness");
  assert.equal(report.videoUrl, null); assert.equal(report.audioUrl, null); assert.equal(report.paidAt, null); assert.equal(report.modelImprovementConsent, null);
  assert.equal(report.termsVersion, principal.termsVersion);
  await expectError(() => service.finalizeInspection(principal, created.id, result()), "artifacts_incomplete");
  await expectError(() => service.publishInspection(principal, created.id, { approved: true }), "review_required");
  await service.uploadArtifact(principal, created.id, "photo", png, "image/png");
  await service.uploadArtifact(principal, created.id, "report", pdf, "application/pdf");
  const review = await service.finalizeInspection(principal, created.id, result());
  assert.equal(review.status, "review"); assert.equal(review.password, null);
  await expectError(() => service.publishInspection(principal, created.id, {}), "invalid_request");
  const ready = await service.publishInspection(principal, created.id, { approved: true });
  assert.equal(ready.status, "ready"); assert.match(ready.password, /^[A-Za-z0-9_-]{20}$/); assert.ok(ready.shareUrl.includes("/r/"));
  [report] = await db.select().from(schema.reports);
  assert.equal(report.passwordHash, `bcrypt-test:${ready.password}`); assert.equal(report.clientEmail, null);
  const rows = await db.select().from(schema.media);
  assert.equal(rows.length, 1); assert.equal(rows[0].source, "harness"); assert.match(rows[0].url, /^\/r\/[^/]+\/assets\//);
  assert.ok(ready.renderedArtifactUrl.includes(`/r/${report.slug}/assets/`));
});

test("user-scoped intake idempotency preserves manifests and detects different content", async () => {
  await reset();
  const first = await service.createInspection(principal, intake());
  const retry = await service.createInspection({ ...principal, keyId: "replacement-key" }, intake());
  assert.equal(first.id, retry.id);
  const changed = intake(); changed.property.address = "Different property";
  await expectError(() => service.createInspection(principal, changed), "idempotency_conflict");
  assert.equal((await db.select().from(schema.reports)).length, 1);
  assert.equal((await db.select().from(schema.harnessUsage))[0].count, 1);
  const secondOwner = await service.createInspection(other, intake());
  assert.notEqual(secondOwner.id, first.id);
});

test("concurrent duplicate creates and conflicting finalizations never create partial or duplicate state", async () => {
  await reset();
  const [a, b] = await Promise.all([
    service.createInspection(principal, intake("concurrent-intake", false)),
    service.createInspection(principal, intake("concurrent-intake", false)),
  ]);
  assert.equal(a.id, b.id);
  assert.equal((await db.select().from(schema.reports)).length, 1);
  assert.equal((await db.select().from(schema.harnessUsage))[0].count, 1);
  const different = result(false); different.analysis.headline = "Concurrent different report";
  const outcomes = await Promise.allSettled([
    service.finalizeInspection(principal, a.id, result(false)),
    service.finalizeInspection(principal, a.id, different),
  ]);
  assert.equal(outcomes.filter(o => o.status === "fulfilled").length, 1);
  assert.equal(outcomes.find(o => o.status === "rejected").reason.code, "result_conflict");
  assert.equal((await db.select().from(schema.findings)).length, 1);
  assert.equal((await service.getInspection(principal, a.id)).status, "review");
});

test("ownership applies to reads, uploads, finalization and publishing", async () => {
  await reset(); const created = await uploaded();
  for (const op of [
    () => service.getInspection(other, created.id),
    () => service.uploadArtifact(other, created.id, "photo", png, "image/png"),
    () => service.finalizeInspection(other, created.id, result()),
    () => service.publishInspection(other, created.id, { approved: true }),
  ]) await expectError(op, "inspection_not_found");
  await expectError(() => service.uploadArtifact(principal, created.id, "unknown", png, "image/png"), "artifact_not_found");
});

test("immutable private uploads tolerate lost responses and reject hashes, content types and masquerading video", async () => {
  await reset(); const created = await service.createInspection(principal, intake());
  failAfterPut = true;
  await service.uploadArtifact(principal, created.id, "photo", png, "image/png");
  await service.uploadArtifact(principal, created.id, "photo", png, "image/png");
  assert.equal(blobWrites, 1);
  await expectError(() => service.uploadArtifact(principal, created.id, "photo", png, "video/mp4"), "artifact_type_mismatch");
  await expectError(() => service.uploadArtifact(principal, created.id, "photo", Buffer.alloc(png.length), "image/png"), "artifact_integrity_mismatch");
  const disguised = Buffer.from("video masquerading as a PNG file");
  assert.throws(() => artifacts.verifyArtifact(asset("x", disguised, "image", "image/png"), disguised, "image/png"), e => e.code === "artifact_signature_mismatch");
  delete process.env.HARNESS_BLOB_READ_WRITE_TOKEN;
  await expectError(() => service.uploadArtifact(principal, created.id, "report", pdf, "application/pdf"), "storage_unavailable");
});

test("result retries are immutable and publish retries return the same stored password", async () => {
  await reset(); const created = await uploaded();
  const first = await service.finalizeInspection(principal, created.id, result());
  const retry = await service.finalizeInspection(principal, created.id, result());
  assert.deepEqual(retry, first); assert.equal((await db.select().from(schema.findings)).length, 1); assert.equal((await db.select().from(schema.media)).length, 1);
  const different = result(); different.analysis.headline = "Different result";
  await expectError(() => service.finalizeInspection(principal, created.id, different), "result_conflict");
  const [a, b] = await Promise.all([service.publishInspection(principal, created.id, { approved: true }), service.publishInspection(principal, created.id, { approved: true })]);
  assert.equal(a.password, b.password);
  assert.equal((await service.finalizeInspection(principal, created.id, result())).status, "ready");
  assert.equal((await service.publishInspection(principal, created.id, { approved: true })).password, a.password);
});

test("failed finding insert rolls back the report transition and all findings/media", async () => {
  await reset(); const created = await uploaded();
  await client.exec("ALTER TABLE finding ADD CONSTRAINT test_reject_title CHECK (title != 'Force failure')");
  const invalid = result(); invalid.findings.push({ ...invalid.findings[0], key: "failure", title: "Force failure" });
  await assert.rejects(() => service.finalizeInspection(principal, created.id, invalid));
  assert.equal((await service.getInspection(principal, created.id)).status, "draft");
  assert.equal((await db.select().from(schema.harnessInspections))[0].resultHash, null);
  assert.equal((await db.select().from(schema.findings)).length, 0); assert.equal((await db.select().from(schema.media)).length, 0);
  await client.exec("ALTER TABLE finding DROP CONSTRAINT test_reject_title");
  assert.equal((await service.finalizeInspection(principal, created.id, result())).status, "review");
});

test("results enforce source duration, timestamp ranges, artifact ownership and file kind", async () => {
  await reset(); const created = await uploaded();
  const variants = [
    r => { r.transcript.durationSec = 31; },
    r => { r.findings[0].timestampSec = 40; },
    r => { r.findings[0].timestampEndSec = 1; },
    r => { r.transcript.utterances[0].end = 40; },
    r => { r.findings[0].artifactKeys = ["foreign-photo"]; },
    r => { r.findings[0].artifactKeys = ["report"]; },
    r => { r.coverArtifactKey = "report"; },
    r => { r.renderedArtifactKey = "photo"; },
    r => { r.processing.transcription = "server"; },
    r => { r.videoUrl = "https://example/video.mp4"; },
  ];
  for (const mutate of variants) { const r = result(); mutate(r); await expectError(() => service.finalizeInspection(principal, created.id, r), "invalid_request"); }
  assert.equal((await service.getInspection(principal, created.id)).status, "draft");
});

test("daily quotas are atomic and duplicate retries do not consume additional quota", async () => {
  await reset();
  await Promise.all(Array.from({ length: 20 }, (_, i) => service.createInspection(principal, intake(`quota-${String(i).padStart(3, "0")}`, false))));
  await expectError(() => service.createInspection(principal, intake("quota-over-limit", false)), "daily_intake_limit");
  assert.equal((await db.select().from(schema.harnessUsage))[0].count, 20);
  assert.equal((await db.select().from(schema.reports)).length, 20);
  const retry = await service.createInspection(principal, intake("quota-000", false)); assert.equal(retry.status, "draft");
  assert.equal((await db.select().from(schema.harnessUsage))[0].count, 20);
  assert.equal((await service.createInspection(other, intake("quota-own-limit", false))).status, "draft");
});

test("manifest validation rejects raw media, oversize bundles, duplicate keys and unexpected fields", () => {
  for (const mutate of [
    v => { v.artifacts[0].contentType = "video/mp4"; }, v => { v.artifacts[0].kind = "audio"; },
    v => { v.artifacts[0].byteLength = contracts.MAX_ARTIFACT_BYTES + 1; },
    v => { v.artifacts.push(v.artifacts[0]); }, v => { v.videoUrl = "https://example/video"; },
    v => { v.property.inspectionDate = "2026-02-30"; },
    v => { v.artifacts = Array.from({ length: 35 }, (_, i) => ({ ...v.artifacts[0], key: `p${i}`, byteLength: contracts.MAX_ARTIFACT_BYTES })); },
  ]) { const v = intake(); mutate(v); assert.equal(contracts.createInspectionSchema.safeParse(v).success, false); }
});

test("harness service has no hosted processing, billing or notification dependencies", () => {
  const source = readFileSync(new URL("../src/lib/harness/service.ts", import.meta.url), "utf8");
  for (const module of ["pipeline", "transcribe", "analyze", "frames", "email", "stripe"])
    assert.ok(!new RegExp(`from [\"'][^\"']*/${module}[\"']`).test(source));
});

test.after(async () => { delete process.env.HARNESS_BLOB_READ_WRITE_TOKEN; await client.close(); });
