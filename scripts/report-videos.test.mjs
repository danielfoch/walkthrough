import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { getTableConfig, PgDialect } from "drizzle-orm/pg-core";
import { asc, eq } from "drizzle-orm";
import { loadSource } from "./helpers/load-source.mjs";

const schema = loadSource("src/lib/db/schema.ts");
const legal = loadSource("src/lib/legal.ts");
const policy = loadSource("src/lib/video-uploads.ts");
const client = new PGlite();
const db = drizzle(client, { schema });
const { reports, clips } = schema;
const dialect = new PgDialect();
for (const table of [reports, clips]) {
  const { name, columns } = getTableConfig(table);
  await client.exec(`CREATE TABLE "${name}" (${columns.map(c =>
    `"${c.name}" ${c.getSQLType()}${c.primary ? " PRIMARY KEY" : ""}${c.notNull ? " NOT NULL" : ""}${c.default === undefined ? "" : ` DEFAULT ${typeof c.default === "object" ? dialect.sqlToQuery(c.default).sql : typeof c.default === "string" ? `'${c.default}'` : c.default}`}`
  ).join(", ")})`);
}
let stored = new Map();
const videos = loadSource("src/lib/report-videos.ts", {
  "./legal": legal,
  "server-only": {}, "./db": { db, ...schema }, "./video-uploads": policy,
  "@vercel/blob": { head: async path => { if (!stored.has(path)) throw new Error("Not found"); return stored.get(path); } },
});
const selected = ["a", "b"].map((letter, index) => ({
  id: `${letter.repeat(8)}-${letter.repeat(4)}-4${letter.repeat(3)}-8${letter.repeat(3)}-${letter.repeat(12)}`,
  name: `Video ${letter.toUpperCase()}.mp4`, contentType: "video/mp4", sizeBytes: 1000 + index,
}));
async function reset() {
  await db.delete(clips); await db.delete(reports); stored = new Map();
  await db.insert(reports).values({ id: "report", userId: "owner", slug: "report", propertyAddress: "Test", status: "draft", termsVersion: legal.TERMS_VERSION, termsAcceptedAt: new Date() });
}
async function land(ticket, sizeBytes = selected.find(v => v.id === ticket.id).sizeBytes) {
  stored.set(ticket.pathname, { pathname: ticket.pathname, url: `https://storage.example/${ticket.pathname}`, contentType: "video/mp4", size: sizeBytes });
  return videos.confirmReportVideo("report", ticket.id, "owner");
}
test.beforeEach(reset);
test.after(() => client.close());

test("video limits apply to the combined batch before any upload", () => {
  assert.equal(policy.validateVideoSelection(selected).ok, true);
  for (const input of [[], [...selected, { ...selected[0], id: selected[1].id }],
    [{ ...selected[0], sizeBytes: 0 }], [{ ...selected[0], sizeBytes: 3_000_000_001 }],
    selected.map(v => ({ ...v, sizeBytes: 1_500_000_001 })), [{ ...selected[0], contentType: "text/html" }],
    Array.from({ length: 11 }, (_, i) => ({ ...selected[0], id: crypto.randomUUID(), name: `${i}.mp4` }))])
    assert.equal(policy.validateVideoSelection(input).ok, false);
  assert.equal(policy.validateVideoSelection([{ ...selected[0], sizeBytes: 3_000_000_000 }]).ok, true);
});

test("registering a batch reserves its total once and retries return the same tickets", async () => {
  const first = await videos.registerReportVideos("report", "owner", selected);
  const retry = await videos.registerReportVideos("report", "owner", [...selected].reverse());
  assert.deepEqual(new Set(retry.map(v => v.pathname)), new Set(first.map(v => v.pathname)));
  assert.equal((await db.select().from(clips)).length, 2);
  assert.equal((await db.select().from(reports))[0].videoSizeBytes, 2001);
  await assert.rejects(videos.registerReportVideos("report", "owner", [{ ...selected[0], sizeBytes: 99 }]), /already|match/i);
  await assert.rejects(videos.registerReportVideos("report", "intruder", selected), /not found/i);
});

test("upload tickets are bound to the owned clip, exact path and reserved size", async () => {
  const [ticket] = await videos.registerReportVideos("report", "owner", selected);
  const signed = await videos.reportVideoUploadPolicy("report", ticket.id, "owner", ticket.pathname);
  assert.equal(signed.maximumSizeInBytes, 1000);
  assert.equal(signed.addRandomSuffix, false);
  assert.equal(signed.allowOverwrite, false);
  await assert.rejects(videos.reportVideoUploadPolicy("report", ticket.id, "intruder", ticket.pathname), /not found/i);
  await assert.rejects(videos.reportVideoUploadPolicy("report", ticket.id, "owner", "foreign/path.mp4"), /path/i);
  await land(ticket);
  await assert.rejects(videos.reportVideoUploadPolicy("report", ticket.id, "owner", ticket.pathname), /already/i);
});

test("completion verifies storage metadata and can safely repeat after a lost response", async () => {
  const [ticket] = await videos.registerReportVideos("report", "owner", selected);
  await assert.rejects(videos.confirmReportVideo("report", ticket.id, "owner"), /storage|upload/i);
  await assert.rejects(land(ticket, 1001), /size/i);
  assert.equal((await db.select().from(clips).where(eq(clips.id, ticket.id)))[0].uploadedAt, null);
  await land(ticket);
  await videos.confirmReportVideo("report", ticket.id, "owner");
  const [row] = await db.select().from(clips).where(eq(clips.id, ticket.id));
  assert.ok(row.uploadedAt);
  assert.equal(row.sizeBytes, 1000);
});

test("finalization requires every uploaded video and persists B before A for the pipeline", async () => {
  const tickets = await videos.registerReportVideos("report", "owner", selected);
  const order = [selected[1].id, selected[0].id];
  await land(tickets[0]);
  await assert.rejects(videos.finalizeReportVideos("report", "owner", order), /upload/i);
  assert.equal((await db.select().from(reports))[0].videoUrl, null);
  await land(tickets[1]);
  // Leaving the post-upload review must not strand a completed batch as a draft.
  assert.equal((await db.select().from(reports))[0].status, "uploaded");
  assert.ok((await db.select().from(reports))[0].videoUrl.endsWith(tickets[0].pathname));
  for (const invalid of [[order[0]], [order[0], order[0]], [order[0], crypto.randomUUID()]])
    await assert.rejects(videos.finalizeReportVideos("report", "owner", invalid), /every|order|match/i);
  await videos.finalizeReportVideos("report", "owner", order);
  assert.deepEqual((await db.select().from(clips).orderBy(asc(clips.orderIndex))).map(c => c.id), order);
  const [report] = await db.select().from(reports);
  assert.equal(report.status, "uploaded");
  assert.equal(report.videoSizeBytes, 2001);
  assert.ok(report.videoUrl.endsWith(tickets[1].pathname));
  await videos.confirmReportVideo("report", tickets[0].id, "owner");
  assert.ok((await db.select().from(reports))[0].videoUrl.endsWith(tickets[1].pathname));
  await videos.finalizeReportVideos("report", "owner", [...order].reverse(), true);
  assert.deepEqual((await db.select().from(clips).orderBy(asc(clips.orderIndex))).map(c => c.id), order);
  await db.update(reports).set({ status: "awaiting_payment" }).where(eq(reports.id, "report"));
  await assert.rejects(videos.finalizeReportVideos("report", "owner", [...order].reverse()), /processing|payment|submitted/i);
  assert.deepEqual((await db.select().from(clips).orderBy(asc(clips.orderIndex))).map(c => c.id), order);
});

test("legacy upload signing cannot overwrite a reserved batch or accept more than 3 GB", async () => {
  let sign;
  const route = loadSource("src/app/api/blob/upload/route.ts", {
    "@vercel/blob/client": { handleUpload: async options => { sign = options.onBeforeGenerateToken; return {}; } },
    "@/lib/db": { db, ...schema }, "@/lib/auth": { requireUser: async () => ({ id: "owner" }) },
    "@/lib/video-uploads": policy, "@/lib/legal": legal,
  });
  await route.POST(new Request("http://localhost", { method: "POST", body: "{}" }));
  const token = await sign("walkthroughs/report/old.mp4", "report");
  assert.equal(token.maximumSizeInBytes, 3_000_000_000);
  await videos.registerReportVideos("report", "owner", selected);
  await assert.rejects(sign("walkthroughs/report/old.mp4", "report"), /already|reserved/i);
});

test("a late legacy callback cannot replace a batch or reset a report in payment", async () => {
  let complete;
  const route = loadSource("src/app/api/blob/upload/route.ts", {
    "@vercel/blob/client": { handleUpload: async options => { complete = options.onUploadCompleted; return {}; } },
    "@/lib/db": { db, ...schema }, "@/lib/auth": { requireUser: async () => ({ id: "owner" }) },
    "@/lib/video-uploads": policy, "@/lib/legal": legal,
  });
  await route.POST(new Request("http://localhost", { method: "POST", body: "{}" }));
  const callback = () => complete({ blob: { url: "https://storage.example/old.mp4", pathname: "walkthroughs/report/old.mp4" }, tokenPayload: JSON.stringify({ reportId: "report", userId: "owner" }) });
  await videos.registerReportVideos("report", "owner", selected);
  await callback();
  assert.equal((await db.select().from(reports))[0].videoUrl, null);
  await db.update(reports).set({ status: "awaiting_payment" }).where(eq(reports.id, "report"));
  await callback();
  assert.equal((await db.select().from(reports))[0].status, "awaiting_payment");
});

test("mobile endpoints cannot mutate browser video batches", async () => {
  const [ticket] = await videos.registerReportVideos("report", "owner", selected);
  const dependencies = {
    "@vercel/blob": { head: async () => { throw new Error("Must not read storage"); } },
    "@/lib/db": { db, ...schema }, "@/lib/db/schema": schema, "@/lib/env": { env: {} },
    "@/lib/mobile-auth": {
      apiUser: async () => ({ id: "owner" }), readJson: req => req.json(),
      bad: (error, status = 400) => Response.json({ error }, { status }), unauthorized: () => Response.json({}, { status: 401 }),
    },
  };
  for (const [path, body, clipId] of [
    ["clips", { contentType: "video/mp4", sizeBytes: 1000, orderIndex: 0 }, undefined],
    ["finish", {}, undefined], ["clips/[clipId]/complete", {}, ticket.id],
  ]) {
    const route = loadSource(`src/app/api/mobile/reports/[id]/${path}/route.ts`, dependencies);
    const response = await route.POST(new Request("http://localhost", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ id: "report", clipId }) });
    assert.equal(response.status, 404);
  }
  assert.equal((await db.select().from(clips)).length, 2);
  assert.equal((await db.select().from(reports))[0].source, "web");
});


test("legacy web reports cannot reserve or sign video uploads without terms acceptance", async () => {
  await db.update(reports).set({ termsVersion: null, termsAcceptedAt: null });
  await assert.rejects(videos.registerReportVideos("report", "owner", selected), /terms/i);
  assert.equal((await db.select().from(clips)).length, 0);
  await db.update(reports).set({ termsVersion: legal.TERMS_VERSION, termsAcceptedAt: new Date() });
  const [ticket] = await videos.registerReportVideos("report", "owner", selected);
  await db.update(reports).set({ termsVersion: null, termsAcceptedAt: null });
  await assert.rejects(videos.reportVideoUploadPolicy("report", ticket.id, "owner", ticket.pathname), /terms/i);
});
