import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";
import { PgDialect } from "drizzle-orm/pg-core";
import * as uploadWait from "../src/lib/wait-for-upload.ts";

const require = createRequire(import.meta.url);
// Run the actual handler, replacing only authentication, database IO and Stripe.
function loadSource(path, dependencies = {}) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const module = { exports: {} };
  new Function("require", "module", "exports", outputText)(
    (name) => dependencies[name] ?? require(name), module, module.exports,
  );
  return module.exports;
}
const legal = loadSource("../src/lib/legal.ts");
const { reports } = loadSource("../src/lib/db/schema.ts");
const domain = loadSource("../src/lib/domain.ts");

function fixture({ signedIn = true, exists = true, uploaded = false, paid = false, accepted = true, checkoutError } = {}) {
  let row = {
    termsVersion: accepted ? legal.TERMS_VERSION : null, termsAcceptedAt: accepted ? new Date() : null,
    id: "report-1", userId: "inspector-1", status: "draft",
    propertyAddress: "42 Test Street", videoUrl: uploaded ? "https://storage.example/video.mp4" : null,
    paidAt: paid ? new Date() : null,
  };
  let reads = 0;
  let checkoutCalls = 0;
  let saved;
  const db = {
    select: () => ({ from: () => ({ where: async (condition) => {
      reads++;
      const query = new PgDialect().sqlToQuery(condition);
      assert.deepEqual(query.params, ["report-1", "inspector-1"], "every read must enforce report ownership");
      return exists ? [row] : [];
    } }) }),
    update: () => ({ set: (data) => ({ where: async () => { saved = data; } }) }),
  };
  const { POST } = loadSource("../src/app/api/reports/[id]/checkout/route.ts", {
    "@/lib/legal": legal,
    "@/lib/db": { db, reports },
    "@/lib/auth": { requireUser: async () => signedIn ? { id: "inspector-1", email: "inspector@example.com" } : null },
    "@/lib/domain": domain,
    "@/lib/wait-for-upload": uploadWait,
    "@/lib/stripe": { createReportCheckout: async (args) => {
      assert.ok(row.videoUrl, "payment must not start before the callback records the video");
      assert.equal(args.reportId, "report-1");
      checkoutCalls++;
      if (checkoutError) throw checkoutError;
      return { id: "cs_test_fixture", url: "https://checkout.stripe.com/test-fixture" };
    } },
  });
  return {
    run: () => POST(new Request("https://app.example/api/reports/report-1/checkout", { method: "POST" }), {
      params: Promise.resolve({ id: "report-1" }),
    }),
    confirm: () => { row = { ...row, status: "uploaded", videoUrl: "https://storage.example/video.mp4" }; },
    get reads() { return reads; },
    get checkoutCalls() { return checkoutCalls; },
    get saved() { return saved; },
  };
}

test("checkout succeeds when the database callback arrives after the browser upload", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const f = fixture();
  const pending = f.run();
  for (let i = 0; i < 12; i++) await Promise.resolve();
  assert.equal(f.reads, 1);
  assert.equal(f.checkoutCalls, 0);
  f.confirm();
  t.mock.timers.tick(1000);
  const response = await pending;
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { url: "https://checkout.stripe.com/test-fixture" });
  assert.equal(f.saved.status, "awaiting_payment");
  assert.equal(f.checkoutCalls, 1);
});

test("checkout requires sign-in before reading reports", async () => {
  const f = fixture({ signedIn: false });
  assert.equal((await f.run()).status, 401);
  assert.equal(f.reads, 0);
  assert.equal(f.checkoutCalls, 0);
});

test("checkout returns 404 for a report outside the signed-in user's records", async () => {
  const f = fixture({ exists: false });
  assert.equal((await f.run()).status, 404);
  assert.equal(f.reads, 1);
  assert.equal(f.checkoutCalls, 0);
});

test("checkout does not charge a report that is already paid", async () => {
  const f = fixture({ uploaded: true, paid: true });
  assert.equal((await f.run()).status, 400);
  assert.equal(f.checkoutCalls, 0);
});

test("checkout times out with a retryable response without starting payment", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const f = fixture();
  const pending = f.run();
  for (let second = 0; second < 16; second++) {
    for (let i = 0; i < 12; i++) await Promise.resolve();
    t.mock.timers.tick(1000);
  }
  assert.equal((await pending).status, 409);
  assert.equal(f.checkoutCalls, 0);
  assert.equal(f.saved, undefined);
});

test("missing payment configuration returns a readable JSON error without changing the report", async () => {
  const f = fixture({ uploaded: true, checkoutError: new Error("Missing required environment variable: STRIPE_SECRET_KEY") });
  const response = await f.run();
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /payment.*set up/i);
  assert.equal(f.saved, undefined);
});

test("unexpected payment failures return JSON without exposing provider details", async () => {
  const f = fixture({ uploaded: true, checkoutError: new Error("Internal payment-provider credentials failure") });
  const response = await f.run();
  assert.equal(response.status, 500);
  const body = await response.json();
  assert.match(body.error, /payment/i);
  assert.doesNotMatch(body.error, /credentials/);
  assert.equal(f.saved, undefined);
});


test("checkout blocks reports without consent before contacting Stripe", async () => {
  const f = fixture({ uploaded: true, accepted: false });
  const response = await f.run();
  assert.equal(response.status, 409);
  assert.match((await response.json()).error, /terms/i);
  assert.equal(f.checkoutCalls, 0);
  assert.equal(f.saved, undefined);
});
