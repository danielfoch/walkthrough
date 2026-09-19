import test from "node:test";
import assert from "node:assert/strict";
import { loadSource } from "./helpers/load-source.mjs";

const errors = loadSource("src/lib/harness/errors.ts");
const schema = loadSource("src/lib/db/schema.ts");
const legal = loadSource("src/lib/legal.ts");
function authFixture() {
  const data = { key: null, lookups: 0, touches: 0 };
  const db = {
    select: () => { data.lookups++; return { from: () => ({ where: () => ({ limit: async () => data.key ? [data.key] : [] }) }) }; },
    update: () => ({ set: () => ({ where: async () => { data.touches++; } }) }),
  };
  const auth = loadSource("src/lib/harness/auth.ts", { "../db": { db }, "../db/schema": schema, "../legal": legal, "./errors": errors, "../env": { env: { appUrl: "https://walkthrough.test" } } });
  return { data, auth };
}
const authHeader = token => new Request("https://walkthrough.test/api/v1/inspections", { headers: { Authorization: `Bearer ${token}` } });

test("API key authorization rejects missing, mobile, expired, revoked and stale-terms credentials", async () => {
  const { data, auth } = authFixture();
  for (const token of ["", "wt_mobile", "wth_short"]) {
    await assert.rejects(() => auth.requireHarnessPrincipal(authHeader(token)), { status: 401 });
  }
  assert.equal(data.lookups, 0);
  const token = auth.newHarnessToken();
  assert.match(token, /^wth_[A-Za-z0-9_-]{43}$/);
  const row = { id: "key-1", userId: "user-1", termsVersion: legal.TERMS_VERSION, termsAcceptedAt: new Date(), expiresAt: new Date(Date.now() + 60000), revokedAt: null, lastUsedAt: null };
  data.key = { ...row, expiresAt: new Date(0) };
  await assert.rejects(() => auth.requireHarnessPrincipal(authHeader(token)), { status: 401 });
  data.key = { ...row, revokedAt: new Date() };
  await assert.rejects(() => auth.requireHarnessPrincipal(authHeader(token)), { status: 401 });
  data.key = { ...row, termsVersion: "old" };
  await assert.rejects(() => auth.requireHarnessPrincipal(authHeader(token)), { status: 403, code: "terms_changed" });
  data.key = row;
  assert.deepEqual(await auth.requireHarnessPrincipal(authHeader(token)), { userId: "user-1", keyId: "key-1", termsVersion: legal.TERMS_VERSION, termsAcceptedAt: row.termsAcceptedAt });
  assert.equal(data.touches, 1);
  assert.notEqual(auth.hashHarnessToken(token), token);
});

const http = loadSource("src/lib/harness/http.ts", { "./auth": { requireHarnessPrincipal: async () => ({ userId: "user-1" }) }, "./errors": errors, "../env": { env: { appUrl: "https://walkthrough.test" } } });
test("body limits apply to streaming bytes even when Content-Length is absent or false", async () => {
  const streaming = () => new Request("https://walkthrough.test", { method: "POST", duplex: "half", body: new ReadableStream({ start(c) { c.enqueue(new Uint8Array(5)); c.enqueue(new Uint8Array(5)); c.close(); } }) });
  await assert.rejects(() => http.readBytesBounded(streaming(), 8), { status: 413 });
  assert.equal((await http.readBytesBounded(streaming(), 10)).byteLength, 10);
  await assert.rejects(() => http.readJsonBounded(new Request("https://walkthrough.test", { method: "POST", body: "{}" })), { status: 415 });
  await assert.rejects(() => http.readJsonBounded(new Request("https://walkthrough.test", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{" })), { status: 400 });
});
test("API errors never reflect internal provider messages or credentials", async () => {
  const response = await http.apiRoute(new Request("https://walkthrough.test"), async () => { throw new Error("provider token=secret-value and transcript private"); });
  assert.equal(response.status, 500);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.doesNotMatch(await response.text(), /secret-value|transcript private/);
});

function mediaFixture() {
  const state = { owner: null, bearer: null, access: false, reads: 0, row: { artifact: { id: "asset", uploadedAt: new Date(), pathname: "harness/path", contentType: "image/png", kind: "image" }, report: { userId: "owner", status: "review" } } };
  const db = { select: () => ({ from: () => ({ innerJoin: () => ({ where: () => ({ limit: async () => state.row ? [state.row] : [] }) }) }) }) };
  const route = loadSource("src/app/r/[slug]/assets/[assetId]/route.ts", {
    "@/lib/db": { db }, "@/lib/db/schema": schema,
    "@/lib/auth": { requireUser: async () => state.owner ? { id: state.owner } : null },
    "@/lib/report-access": { hasAccess: async () => state.access },
    "@/lib/harness/auth": { requireHarnessPrincipal: async () => ({ userId: state.bearer }) },
    "@/lib/harness/http": http,
    "@vercel/blob": { get: async () => { state.reads++; return { statusCode: 200, stream: new ReadableStream({ start(c) { c.enqueue(new Uint8Array([1,2,3])); c.close(); } }) }; } },
  });
  const call = (bearer = false) => route.GET(new Request("https://walkthrough.test/r/slug/assets/asset", { headers: bearer ? { Authorization: "Bearer test" } : {} }), { params: Promise.resolve({ slug: "slug", assetId: "asset" }) });
  return { state, call };
}
test("private artifacts require owner identity or a published report access cookie; no storage read before authorization", async () => {
  process.env.HARNESS_BLOB_READ_WRITE_TOKEN = "test-private-token";
  const { state, call } = mediaFixture();
  assert.equal((await call()).status, 404);
  state.owner = "other";
  assert.equal((await call()).status, 404);
  state.access = true;
  assert.equal((await call()).status, 404, "even a cookie cannot open a draft");
  assert.equal(state.reads, 0);
  state.owner = "owner";
  const ownerResponse = await call();
  assert.equal(ownerResponse.status, 200);
  assert.equal(ownerResponse.headers.get("cache-control"), "private, no-store");
  state.owner = null;
  state.access = false;
  state.bearer = "other";
  assert.equal((await call(true)).status, 404);
  state.bearer = "owner";
  assert.equal((await call(true)).status, 200);
  state.row.report.status = "ready";
  state.access = true;
  state.row.artifact.kind = "pdf";
  state.row.artifact.contentType = "application/pdf";
  const clientResponse = await call();
  assert.equal(clientResponse.status, 200);
  assert.match(clientResponse.headers.get("content-disposition"), /^attachment/);
  assert.equal(clientResponse.headers.get("x-content-type-options"), "nosniff");
  delete process.env.HARNESS_BLOB_READ_WRITE_TOKEN;
});
