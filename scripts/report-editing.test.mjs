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
