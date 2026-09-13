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
const { reports, findings, media } = schema;
const dialect = new PgDialect();
// Real PostgreSQL tables from the production columns, including defaults.
for (const table of [reports, findings, media]) {
  const { name, columns } = getTableConfig(table);
  await client.exec(`CREATE TABLE "${name}" (${columns.map(c =>
    `"${c.name}" ${c.getSQLType()}${c.primary ? " PRIMARY KEY" : ""}${c.notNull ? " NOT NULL" : ""}${c.default === undefined ? "" : ` DEFAULT ${typeof c.default === "object" ? dialect.sqlToQuery(c.default).sql : typeof c.default === "string" ? `'${c.default}'` : c.default}`}`
  ).join(", ")})`);
}

let signedIn = true;
let blob = null;
let invalidated = [];
const actions = loadSource("src/app/dashboard/reports/[id]/actions.ts", {
  "@/lib/db": { db, ...schema }, "@/lib/db/schema": schema,
  "@/lib/auth": { requireUser: async () => signedIn ? { id: "owner" } : null },
  "@/lib/domain": domain, "@/lib/pipeline": { publishReport: async () => {} },
  "@vercel/blob": { head: async () => blob },
  "next/cache": { revalidatePath: path => invalidated.push(path) },
});

async function reset() {
  await db.delete(media); await db.delete(findings); await db.delete(reports);
  signedIn = true; invalidated = [];
  await db.insert(reports).values([
    { id: "report", userId: "owner", slug: "public-report", propertyAddress: "Test", status: "review" },
    { id: "foreign", userId: "someone-else", slug: "foreign", propertyAddress: "Elsewhere", status: "review" },
  ]);
  await db.insert(findings).values([
    ...["a", "b", "c"].map((id, orderIndex) => ({ id, reportId: "report", orderIndex })),
    { id: "outside", reportId: "foreign", orderIndex: 0 },
  ].map(row => ({ ...row, title: row.id, severity: "note", section: "other", whatWeFound: "Found", whatItMeans: "Means", whatToDo: "Do" })));
}
const order = async () => (await db.select().from(findings).where(eq(findings.reportId, "report")).orderBy(asc(findings.orderIndex))).map(f => [f.id, f.orderIndex]);

test("reordering persists the complete sequence and invalidates editor, preview and published report", async () => {
  await reset();
  assert.equal(typeof actions.reorderFindings, "function", "reorder action is missing");
  assert.deepEqual(await actions.reorderFindings("report", ["c", "a", "b"]), { ok: true });
  assert.deepEqual(await order(), [["c", 0], ["a", 1], ["b", 2]]);
  assert.ok(invalidated.includes("/dashboard/reports/report/preview"));
  assert.ok(invalidated.includes("/r/public-report"));
});

test("invalid or stale orders cannot partially change findings", async () => {
  for (const ids of [["a", "a", "c"], ["c", "a"], ["c", "a", "outside"], ["c", "a", "b", "missing"], []]) {
    await reset();
    assert.equal(typeof actions.reorderFindings, "function", "reorder action is missing");
    assert.equal((await actions.reorderFindings("report", ids)).ok, false);
    assert.deepEqual(await order(), [["a", 0], ["b", 1], ["c", 2]]);
  }
});

test("reordering requires ownership, sign-in and an editable report", async () => {
  await reset();
  assert.equal(typeof actions.reorderFindings, "function", "reorder action is missing");
  assert.equal((await actions.reorderFindings("foreign", ["outside"])).ok, false);
  signedIn = false;
  assert.equal((await actions.reorderFindings("report", ["c", "b", "a"])).ok, false);
  signedIn = true;
  await db.update(reports).set({ status: "capturing" }).where(eq(reports.id, "report"));
  assert.equal((await actions.reorderFindings("report", ["c", "b", "a"])).ok, false);
  assert.deepEqual(await order(), [["a", 0], ["b", 1], ["c", 2]]);
});

test("photo attachment appends multiple images and retrying does not duplicate them", async () => {
  await reset();
  assert.equal(typeof actions.attachFindingPhoto, "function", "photo action is missing");
  for (const id of ["photo-1", "photo-2", "photo-2"]) {
    const pathname = `finding-photos/report/a/${id}.jpg`;
    blob = { pathname, url: `https://store.public.blob.vercel-storage.com/${pathname}`, contentType: "image/jpeg", size: 1024 };
    assert.equal((await actions.attachFindingPhoto("report", "a", pathname)).ok, true);
  }
  const rows = await db.select().from(media).orderBy(asc(media.orderIndex));
  assert.deepEqual(rows.map(m => [m.findingId, m.orderIndex, m.source]), [["a", 0, "upload"], ["a", 1, "upload"]]);
});

test("photo attachment rejects foreign paths, oversized files and unsupported content", async () => {
  await reset();
  assert.equal(typeof actions.attachFindingPhoto, "function", "photo action is missing");
  assert.equal((await actions.attachFindingPhoto("report", "outside", "finding-photos/foreign/outside/p.jpg")).ok, false);
  assert.equal((await actions.attachFindingPhoto("report", "a", "finding-photos/report/b/p.jpg")).ok, false);
  const pathname = "finding-photos/report/a/photo.jpg";
  blob = { pathname, url: "https://store.public.blob.vercel-storage.com/photo", contentType: "text/html", size: 1024 };
  assert.equal((await actions.attachFindingPhoto("report", "a", pathname)).ok, false);
  blob = { ...blob, contentType: "image/jpeg", size: 11 * 1024 * 1024 };
  assert.equal((await actions.attachFindingPhoto("report", "a", pathname)).ok, false);
  assert.deepEqual(await db.select().from(media), []);
});

async function seedPhotos() {
  await db.insert(media).values([
    { id: "captured", reportId: "report", findingId: "a", source: "frame", orderIndex: 0 },
    { id: "uploaded", reportId: "report", findingId: "a", source: "upload", orderIndex: 1 },
    { id: "other-finding", reportId: "report", findingId: "b", orderIndex: 0 },
    { id: "foreign-photo", reportId: "foreign", findingId: "outside", orderIndex: 0 },
    { id: "clip", reportId: "report", findingId: "a", type: "video_clip", orderIndex: 2 },
  ].map(row => ({ type: "image", url: `https://storage.example/${row.id}.jpg`, ...row })));
}
const photoIds = async () => (await db.select().from(media).orderBy(asc(media.id))).map(m => m.id);

test("removing captured and uploaded photos persists without deleting other media or findings", async () => {
  await reset(); await seedPhotos();
  for (const id of ["captured", "uploaded"]) {
    assert.deepEqual(await actions.removeFindingPhoto("report", "a", id), { ok: true });
    assert.equal((await photoIds()).includes(id), false);
  }
  assert.deepEqual(await photoIds(), ["clip", "foreign-photo", "other-finding"]);
  assert.deepEqual(await order(), [["a", 0], ["b", 1], ["c", 2]]);
  for (const path of ["/dashboard/reports/report", "/dashboard/reports/report/preview", "/r/public-report"])
    assert.ok(invalidated.includes(path));
});

test("photo removal requires sign-in, report ownership and an editable state", async () => {
  await reset(); await seedPhotos();
  const original = await photoIds();
  signedIn = false;
  assert.equal((await actions.removeFindingPhoto("report", "a", "uploaded")).ok, false);
  signedIn = true;
  assert.equal((await actions.removeFindingPhoto("foreign", "outside", "foreign-photo")).ok, false);
  await db.update(reports).set({ status: "capturing" }).where(eq(reports.id, "report"));
  assert.equal((await actions.removeFindingPhoto("report", "a", "uploaded")).ok, false);
  assert.deepEqual(await photoIds(), original);
  assert.deepEqual(invalidated, []);
});

test("photo removal rejects another finding, another report and video media", async () => {
  await reset(); await seedPhotos();
  const original = await photoIds();
  for (const [findingId, photoId] of [["a", "other-finding"], ["a", "foreign-photo"], ["outside", "foreign-photo"], ["missing", "uploaded"], ["a", "clip"]])
    assert.equal((await actions.removeFindingPhoto("report", findingId, photoId)).ok, false);
  assert.deepEqual(await photoIds(), original);
  assert.deepEqual(invalidated, []);
});

test("a lost removal response can be retried and published reports remain editable", async () => {
  await reset(); await seedPhotos();
  await db.update(reports).set({ status: "ready" }).where(eq(reports.id, "report"));
  assert.deepEqual(await actions.removeFindingPhoto("report", "a", "uploaded"), { ok: true });
  invalidated = [];
  assert.deepEqual(await actions.removeFindingPhoto("report", "a", "uploaded"), { ok: true });
  assert.equal((await photoIds()).includes("uploaded"), false);
  assert.ok(invalidated.includes("/r/public-report"));
});

test("removing the cover photo also clears its image from the report header", async () => {
  await reset(); await seedPhotos();
  await db.update(reports).set({ coverImageUrl: "https://storage.example/captured.jpg" }).where(eq(reports.id, "report"));
  assert.deepEqual(await actions.removeFindingPhoto("report", "a", "uploaded"), { ok: true });
  let [report] = await db.select().from(reports).where(eq(reports.id, "report"));
  assert.equal(report.coverImageUrl, "https://storage.example/captured.jpg", "removing a different photo must keep the cover");
  assert.deepEqual(await actions.removeFindingPhoto("report", "a", "captured"), { ok: true });
  [report] = await db.select().from(reports).where(eq(reports.id, "report"));
  assert.equal(report.coverImageUrl, null);
  assert.equal((await photoIds()).includes("captured"), false);
});

test("photo upload signing enforces ownership, editable status and the exact finding directory", async () => {
  await reset();
  const { POST } = loadSource("src/app/api/blob/finding-photo/route.ts", {
    "@/lib/db": { db, ...schema },
    "@/lib/auth": { requireUser: async () => signedIn ? { id: "owner" } : null },
    "@vercel/blob/client": { handleUpload: async ({ body, onBeforeGenerateToken }) =>
      onBeforeGenerateToken(body.pathname, JSON.stringify(body.payload)) },
  });
  const run = (reportId, findingId, pathname) => POST(new Request("http://localhost/api/blob/finding-photo", {
    method: "POST", body: JSON.stringify({ pathname, payload: { reportId, findingId } }),
  }));
  const valid = await run("report", "a", "finding-photos/report/a/test.jpg");
  assert.equal(valid.status, 200);
  const policy = await valid.json();
  assert.ok(policy.allowedContentTypes.includes("image/jpeg"));
  assert.ok(!policy.allowedContentTypes.includes("video/mp4"));
  for (const args of [
    ["foreign", "outside", "finding-photos/foreign/outside/test.jpg"],
    ["report", "outside", "finding-photos/report/outside/test.jpg"],
    ["report", "a", "finding-photos/report/b/test.jpg"],
    ["report", "a", "finding-photos/report/a/../b/test.jpg"],
  ]) assert.equal((await run(...args)).status, 400);
  signedIn = false;
  assert.equal((await run("report", "a", "finding-photos/report/a/test.jpg")).status, 400);
  signedIn = true;
  await db.update(reports).set({ status: "capturing" }).where(eq(reports.id, "report"));
  assert.equal((await run("report", "a", "finding-photos/report/a/test.jpg")).status, 400);
});

test.after(() => client.close());
