import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import { loadSource } from "./helpers/load-source.mjs";

const legal = loadSource("src/lib/legal.ts");
const schema = loadSource("src/lib/db/schema.ts");
const client = new PGlite();
const db = drizzle(client, { schema });
const journal = JSON.parse(readFileSync(new URL("../drizzle/meta/_journal.json", import.meta.url), "utf8"));
// Apply the shipped SQL, including upgrading a populated legacy database.
for (const migration of journal.entries.slice(0, -1)) await client.exec(readFileSync(new URL(`../drizzle/${migration.tag}.sql`, import.meta.url), "utf8"));
await client.exec(`INSERT INTO "user" (id) VALUES ('owner'); INSERT INTO report (id, slug, user_id, property_address) VALUES ('legacy', 'legacy', 'owner', 'Test property');`);
await client.exec(readFileSync(new URL(`../drizzle/${journal.entries.at(-1).tag}.sql`, import.meta.url), "utf8"));
const legacy = (await db.select().from(schema.reports))[0];
let userId = "owner";
const dependencies = {
  "@/lib/db": { db, ...schema },
  "@/lib/auth": { requireUser: async () => userId ? { id: userId } : null },
  "@/lib/legal": legal,
  "@/lib/recipients": loadSource("src/lib/recipients.ts"),
};
const creation = loadSource("src/app/api/reports/route.ts", dependencies);
const consent = loadSource("src/app/api/reports/[id]/consent/route.ts", dependencies);
const valid = { propertyAddress: "Test property", termsAccepted: true, termsVersion: legal.TERMS_VERSION };
const optedIn = { ...valid, modelImprovement: true, improvementVersion: legal.IMPROVEMENT_VERSION };
const request = (body, method = "POST") => new Request("http://localhost/api/reports", { method, ...(method === "DELETE" ? {} : { body: JSON.stringify(body) }) });
const context = id => ({ params: Promise.resolve({ id }) });
const row = async id => (await db.select().from(schema.reports).where(eq(schema.reports.id, id)))[0];
const create = async body => { const result = await creation.POST(request(body)); assert.equal(result.status, 200); return (await result.json()).id; };
test.beforeEach(() => { userId = "owner"; });
test.after(() => client.close());

test("migration leaves historical reports without acceptance or training permission", () => {
  assert.equal(legacy.termsVersion, null);
  assert.equal(legacy.termsAcceptedAt, null);
  assert.equal(legacy.modelImprovementConsent, null);
  assert.equal(legal.hasAcceptedTerms(legacy), false);
  assert.equal(legal.improvementEnabled(legacy.modelImprovementConsent), false);
});

test("server rejects missing, stale, coerced or malformed consent and invalid details before inserting", async () => {
  const before = (await db.select().from(schema.reports)).length;
  for (const body of [null, [], {}, { propertyAddress: "Test" }, { ...valid, termsAccepted: "true" },
    { ...valid, termsAccepted: false }, { ...valid, termsVersion: "old" }, { ...valid, modelImprovement: "false" },
    { ...valid, modelImprovement: true }, { ...optedIn, improvementVersion: "old" },
    { ...valid, propertyAddress: 123 }, { ...valid, inspectionDate: "invalid" }]) {
    assert.equal((await creation.POST(request(body))).status, 400, JSON.stringify(body));
  }
  assert.equal((await creation.POST(new Request("http://localhost", { method: "POST", body: "{" }))).status, 400);
  assert.equal((await db.select().from(schema.reports)).length, before);
});

test("acceptance stores server time and ownership; declining improvement still creates a report", async () => {
  const before = Date.now();
  const id = await create({ ...valid, modelImprovement: false, termsAcceptedAt: "1999-01-01", userId: "other" });
  const saved = await row(id);
  assert.equal(saved.userId, "owner");
  assert.equal(saved.termsVersion, legal.TERMS_VERSION);
  assert.ok(saved.termsAcceptedAt.getTime() >= before);
  assert.equal(saved.modelImprovementConsent, null);
  assert.equal(legal.improvementEnabled(saved.modelImprovementConsent), false);
});

test("opt-in is per-report and withdrawal retains evidence, survives retries and cannot be silently reversed", async () => {
  const id = await create(optedIn);
  const other = await create(valid);
  const original = await row(id);
  assert.equal(legal.improvementEnabled(original.modelImprovementConsent), true);
  assert.equal(legal.improvementEnabled((await row(other)).modelImprovementConsent), false);
  assert.equal((await consent.DELETE(request(null, "DELETE"), context(id))).status, 200);
  const withdrawn = await row(id);
  assert.equal(legal.improvementEnabled(withdrawn.modelImprovementConsent), false);
  assert.ok(withdrawn.modelImprovementConsent.withdrawnAt);
  assert.equal(withdrawn.modelImprovementConsent.grantedAt, original.modelImprovementConsent.grantedAt);
  assert.equal(withdrawn.termsAcceptedAt.getTime(), original.termsAcceptedAt.getTime());
  await consent.DELETE(request(null, "DELETE"), context(id));
  await consent.POST(request(optedIn), context(id));
  assert.deepEqual((await row(id)).modelImprovementConsent, withdrawn.modelImprovementConsent);
});

test("legacy report accepts explicit consent before continuing; an acceptance retry preserves its first choice", async () => {
  assert.equal((await consent.POST(request({}), context("legacy"))).status, 400);
  assert.equal((await consent.POST(request(valid), context("legacy"))).status, 200);
  assert.equal(legal.hasAcceptedTerms(await row("legacy")), true);
  assert.equal((await row("legacy")).modelImprovementConsent, null);
  await consent.POST(request(optedIn), context("legacy"));
  assert.equal((await row("legacy")).modelImprovementConsent, null);
});

test("another user and unauthenticated callers cannot read or change report consent", async () => {
  const id = await create(optedIn);
  userId = "other";
  assert.equal((await consent.POST(request(valid), context(id))).status, 404);
  assert.equal((await consent.DELETE(request(null, "DELETE"), context(id))).status, 404);
  userId = null;
  assert.equal((await creation.POST(request(valid))).status, 401);
  assert.equal((await consent.POST(request(valid), context(id))).status, 401);
  assert.equal((await consent.DELETE(request(null, "DELETE"), context(id))).status, 401);
  assert.equal(legal.improvementEnabled((await row(id)).modelImprovementConsent), true);
});
