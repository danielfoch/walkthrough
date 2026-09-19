import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import { loadSource } from "./helpers/load-source.mjs";

const schema = loadSource("src/lib/db/schema.ts");
const legal = loadSource("src/lib/legal.ts");
const domain = loadSource("src/lib/domain.ts");
const errors = loadSource("src/lib/harness/errors.ts");
const env = { appUrl: "https://walkthrough.test", authSecret: "local-tests-only-secret-with-32-characters" };
const database = new PGlite();
for (const file of readdirSync(new URL("../drizzle/", import.meta.url)).filter(file => file.endsWith(".sql")).sort()) {
  await database.exec(readFileSync(new URL(`../drizzle/${file}`, import.meta.url), "utf8"));
}
const db = drizzle(database, { schema });
let signedInUser = null;
const revalidated = [];
const auth = loadSource("src/lib/harness/auth.ts", {
  "../db": { db }, "../db/schema": schema, "../legal": legal, "../env": { env }, "./errors": errors,
});
const contracts = loadSource("src/lib/harness/oauth-contracts.ts", { "../env": { env } });
const oauth = loadSource("src/lib/harness/oauth.ts", {
  "server-only": {}, "../db": { db, ...schema }, "../legal": legal, "./oauth-contracts": contracts,
});
class Redirect extends Error {
  constructor(url) { super("redirect"); this.url = url; }
}
const navigation = { redirect: url => { throw new Redirect(url); } };
const requireUser = async () => signedInUser ? { id: signedInUser, email: `${signedInUser}@example.test` } : null;
const actions = loadSource("src/app/oauth/authorize/actions.ts", {
  "next/navigation": navigation, "@/lib/auth": { requireUser }, "@/lib/harness/oauth": oauth, "@/lib/legal": legal,
});
const Link = { default: ({ children, ...props }) => createElement("a", props, children) };
const consentPage = loadSource("src/app/oauth/authorize/page.tsx", {
  "next/link": Link, "next/navigation": navigation, "@/lib/auth": { requireUser }, "@/lib/harness/oauth": oauth,
  "@/lib/legal": legal, "./actions": actions,
}).default;
const connections = loadSource("src/app/dashboard/connections/actions.ts", {
  "next/cache": { revalidatePath: value => revalidated.push(value) }, "@/lib/auth": { requireUser },
  "@/lib/db": { db }, "@/lib/db/schema": schema, "@/lib/legal": legal, "@/lib/harness/auth": auth,
});

const callback = "https://connector.example/callback?registered=1";
const authorization = () => ({ response_type: "code", client_id: "client-1", redirect_uri: callback, scope: "walkthrough:inspections", code_challenge: "a".repeat(43), code_challenge_method: "S256", resource: env.appUrl + "/mcp", state: "browser-state" });
const form = values => {
  const value = new FormData();
  for (const [key, entry] of Object.entries(values)) value.set(key, entry);
  return value;
};
async function redirected(operation) {
  try { await operation(); } catch (error) {
    assert.ok(error instanceof Redirect, `Expected redirect, got ${error}`);
    return new URL(error.url, env.appUrl);
  }
  assert.fail("Expected an application redirect");
}
async function reset() {
  await db.delete(schema.users);
  await db.delete(schema.oauthClients);
  await db.insert(schema.users).values([{ id: "owner" }, { id: "other" }]);
  await db.insert(schema.oauthClients).values({ clientId: "client-1", clientName: "Test connector", redirectUris: [callback] });
  signedInUser = "owner";
  revalidated.length = 0;
}

test("OAuth cancel bypasses required browser checkbox and creates no grant", async () => {
  await reset();
  const tree = await consentPage({ searchParams: Promise.resolve(authorization()) });
  const document = new JSDOM(renderToStaticMarkup(tree)).window.document;
  assert.equal(document.querySelector('input[name="termsAccepted"]').required, true);
  assert.equal(document.querySelector('button[value="deny"]').formNoValidate, true);
  assert.equal(document.querySelector('button[value="allow"]').formNoValidate, false);
  const location = await redirected(() => actions.authorizeConnection(form({ request: JSON.stringify({ ...authorization(), state: "" }), decision: "deny" })));
  assert.equal(location.origin, "https://connector.example");
  assert.equal(location.searchParams.get("error"), "access_denied");
  assert.equal(location.searchParams.get("registered"), "1");
  assert.equal(location.searchParams.has("state"), true);
  assert.equal(location.searchParams.get("state"), "");
  assert.equal((await db.select().from(schema.oauthConnections)).length, 0);
  assert.equal((await db.select().from(schema.oauthCodes)).length, 0);
});

test("OAuth consent action validates callbacks before any redirect or grant", async () => {
  await reset();
  for (const redirect_uri of ["https://unregistered.example/callback", "javascript:alert(1)", "https://connector.example/callback?registered=other"]) {
    const request = { ...authorization(), redirect_uri };
    await assert.rejects(() => actions.authorizeConnection(form({ request: JSON.stringify(request), decision: "deny" })), error => !(error instanceof Redirect));
    const tree = await consentPage({ searchParams: Promise.resolve(request) });
    assert.match(renderToStaticMarkup(tree), /connection request isn’t valid/);
  }
  assert.equal((await db.select().from(schema.oauthConnections)).length, 0);
});

test("OAuth sign-in return reconstructs only validated authorization fields", async () => {
  await reset();
  signedInUser = null;
  const raw = { ...authorization(), next: "https://attacker.example", userId: "other", extra: "untrusted" };
  for (const call of [
    () => consentPage({ searchParams: Promise.resolve(raw) }),
    () => actions.authorizeConnection(form({ request: JSON.stringify(raw), decision: "allow", termsAccepted: "on", termsVersion: legal.TERMS_VERSION })),
  ]) {
    const location = await redirected(call);
    assert.equal(location.origin, env.appUrl);
    assert.equal(location.pathname, "/signin");
    const resume = new URL(location.searchParams.get("next"), env.appUrl);
    assert.equal(resume.origin, env.appUrl);
    assert.equal(resume.pathname, "/oauth/authorize");
    assert.equal(resume.searchParams.get("redirect_uri"), callback);
    assert.equal(resume.searchParams.get("state"), "browser-state");
    for (const key of ["next", "userId", "extra"]) assert.equal(resume.searchParams.has(key), false);
  }
});

test("OAuth approval requires current consent and uses only the signed-in owner", async () => {
  await reset();
  const request = JSON.stringify({ ...authorization(), userId: "other" });
  for (const consent of [{}, { termsAccepted: "on", termsVersion: "old" }]) {
    await assert.rejects(() => actions.authorizeConnection(form({ request, decision: "allow", ...consent })), /current terms/);
  }
  assert.equal((await db.select().from(schema.oauthCodes)).length, 0);
  const location = await redirected(() => actions.authorizeConnection(form({ request, decision: "allow", termsAccepted: "on", termsVersion: legal.TERMS_VERSION })));
  assert.equal(location.origin, "https://connector.example");
  assert.equal(location.searchParams.get("state"), "browser-state");
  assert.match(location.searchParams.get("code"), /^wtc_/);
  const [connection] = await db.select().from(schema.oauthConnections);
  assert.equal(connection.userId, "owner");
  assert.equal(connection.termsVersion, legal.TERMS_VERSION);
});

test("Sign-in return paths reject normalized external URLs, arrays and controls", async () => {
  const { safeReturnPath } = loadSource("src/lib/return-path.ts");
  for (const value of ["//attacker.example", "/\\attacker.example", "https://attacker.example", "/\n/attacker.example", ["/dashboard", "/other"], null, "relative"]) {
    assert.equal(safeReturnPath(value), "/dashboard");
  }
  assert.equal(safeReturnPath("/oauth/authorize?client_id=client-1&state=ok"), "/oauth/authorize?client_id=client-1&state=ok");
  const page = loadSource("src/app/signin/page.tsx", {
    "next/link": Link, "next/navigation": navigation, "@/lib/return-path": { safeReturnPath },
    "@/lib/auth": { auth: async () => ({ user: { id: "owner" } }), signIn: async () => {} },
  }).default;
  const location = await redirected(() => page({ searchParams: Promise.resolve({ next: "/\\attacker.example" }) }));
  assert.equal(location.origin, env.appUrl);
  assert.equal(location.pathname, "/dashboard");
});

test("Key creation stores only a hash after consent and revocation is owner-scoped", async () => {
  await reset();
  const values = { label: "My agent", termsAccepted: "on", termsVersion: legal.TERMS_VERSION };
  const missing = await connections.createConnectionKey({}, form({ label: values.label }));
  assert.match(missing.error, /current terms/);
  assert.equal((await db.select().from(schema.harnessKeys)).length, 0);
  const issued = await connections.createConnectionKey({}, form(values));
  assert.match(issued.token, /^wth_/);
  const [key] = await db.select().from(schema.harnessKeys);
  assert.equal(key.userId, "owner");
  assert.equal(key.tokenHash, auth.hashHarnessToken(issued.token));
  assert.notEqual(key.tokenHash, issued.token);
  signedInUser = "other";
  await connections.revokeConnectionKey(form({ id: key.id }));
  assert.equal((await db.select().from(schema.harnessKeys))[0].revokedAt, null);
  signedInUser = "owner";
  await connections.revokeConnectionKey(form({ id: key.id }));
  assert.ok((await db.select().from(schema.harnessKeys))[0].revokedAt);
});

test("Disconnecting an OAuth family denies access even before individual keys are revoked", async () => {
  await reset();
  await db.insert(schema.oauthConnections).values({ id: "family", userId: "owner", clientId: "client-1", label: "App", scope: contracts.OAUTH_SCOPE, resource: contracts.oauthResource(), termsVersion: legal.TERMS_VERSION, termsAcceptedAt: new Date() });
  const token = auth.newHarnessToken();
  await db.insert(schema.harnessKeys).values({ id: "oauth-access", userId: "owner", tokenHash: auth.hashHarnessToken(token), oauthConnectionId: "family", label: "App", termsVersion: legal.TERMS_VERSION, termsAcceptedAt: new Date(), expiresAt: new Date(Date.now() + 60000) });
  const request = () => new Request(env.appUrl + "/mcp", { headers: { authorization: "Bearer " + token } });
  assert.equal((await auth.requireHarnessPrincipal(request())).userId, "owner");
  signedInUser = "other";
  await connections.revokeOAuthConnection(form({ id: "family" }));
  assert.equal((await auth.requireHarnessPrincipal(request())).userId, "owner");
  await db.update(schema.oauthConnections).set({ revokedAt: new Date() }).where(eq(schema.oauthConnections.id, "family"));
  assert.equal((await db.select().from(schema.harnessKeys))[0].revokedAt, null);
  await assert.rejects(() => auth.requireHarnessPrincipal(request()), { status: 401 });
  signedInUser = "owner";
  await connections.revokeOAuthConnection(form({ id: "family" }));
  assert.ok((await db.select().from(schema.harnessKeys))[0].revokedAt);
});

test("OAuth access rejects a family with another owner, resource or scope", async () => {
  await reset();
  const connection = { id: "family", userId: "owner", clientId: "client-1", label: "App", scope: contracts.OAUTH_SCOPE, resource: contracts.oauthResource(), termsVersion: legal.TERMS_VERSION, termsAcceptedAt: new Date() };
  await db.insert(schema.oauthConnections).values(connection);
  const token = auth.newHarnessToken();
  await db.insert(schema.harnessKeys).values({ id: "oauth-access", userId: "owner", tokenHash: auth.hashHarnessToken(token), oauthConnectionId: "family", label: "App", termsVersion: legal.TERMS_VERSION, termsAcceptedAt: new Date(), expiresAt: new Date(Date.now() + 60000) });
  for (const update of [{ userId: "other" }, { resource: "https://different.example/mcp" }, { scope: "other-scope" }]) {
    await db.update(schema.oauthConnections).set({ userId: connection.userId, resource: connection.resource, scope: connection.scope, ...update });
    await assert.rejects(() => auth.requireHarnessPrincipal(new Request(env.appUrl, { headers: { authorization: "Bearer " + token } })), { status: 401 });
  }
});

test("Dashboard publication routes imported reports through harness ownership instead of the paid pipeline", async () => {
  await reset();
  const invoked = [];
  const reportActions = loadSource("src/app/dashboard/reports/[id]/actions.ts", {
    "next/cache": { revalidatePath: value => revalidated.push(value) }, "@vercel/blob": { head: async () => {} },
    "@/lib/db": { db, ...schema }, "@/lib/db/schema": schema, "@/lib/auth": { requireUser }, "@/lib/domain": domain,
    "@/lib/pipeline": { publishReport: async id => invoked.push({ legacy: id }) },
    "@/lib/harness/service": { publishInspection: async (principal, id, consent) => invoked.push({ principal, id, consent }) },
  });
  await db.insert(schema.reports).values({ id: "imported", slug: "report-slug", userId: "owner", propertyAddress: "Fixture", source: "harness", status: "review", termsVersion: legal.TERMS_VERSION, termsAcceptedAt: new Date() });
  await db.insert(schema.harnessInspections).values({ id: "intake", reportId: "imported", userId: "owner", keyId: "old-key", idempotencyKey: "fixture-123", requestHash: "a".repeat(64), harness: { name: "Fixture", sourceSha256: "a".repeat(64), durationSec: 4 } });
  signedInUser = "other";
  assert.equal((await reportActions.publishReport("imported")).ok, false);
  assert.equal(invoked.length, 0);
  signedInUser = "owner";
  assert.deepEqual(await reportActions.publishReport("imported"), { ok: true });
  assert.equal(invoked.length, 1);
  assert.equal(invoked[0].principal.userId, "owner");
  assert.equal(invoked[0].principal.keyId, "dashboard");
  assert.equal(invoked[0].id, "intake");
  assert.deepEqual(invoked[0].consent, { approved: true });
  assert.equal(invoked[0].legacy, undefined);
});

test("Report cookies cover asset paths while owners can preview without a report cookie", async () => {
  await reset();
  const values = new Map();
  let cookieOptions;
  const access = loadSource("src/lib/report-access.ts", {
    "server-only": {}, "./env": { env }, "next/headers": { cookies: async () => ({
      set: (name, value, options) => { values.set(name, { value }); cookieOptions = options; },
      get: name => values.get(name), delete: name => values.delete(name),
    }) },
  });
  await access.grantAccess("report-slug");
  assert.equal(cookieOptions.path, "/r/report-slug");
  assert.equal(cookieOptions.httpOnly, true);
  assert.equal(cookieOptions.sameSite, "lax");
  assert.equal(await access.hasAccess("report-slug"), true);
  assert.equal(await access.hasAccess("another-slug"), false);
  const http = loadSource("src/lib/harness/http.ts", { "./auth": auth, "./errors": errors, "../env": { env } });
  let blobReads = 0;
  const row = { artifact: { uploadedAt: new Date(), pathname: "private/image", contentType: "image/png", kind: "image" }, report: { userId: "owner", status: "review" } };
  const route = loadSource("src/app/r/[slug]/assets/[assetId]/route.ts", {
    "@/lib/db": { db: { select: () => ({ from: () => ({ innerJoin: () => ({ where: () => ({ limit: async () => [row] }) }) }) }) } },
    "@/lib/db/schema": schema, "@/lib/auth": { requireUser }, "@/lib/report-access": access,
    "@/lib/harness/auth": auth, "@/lib/harness/http": http,
    "@vercel/blob": { get: async () => { blobReads++; return { statusCode: 200, stream: new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array([1])); controller.close(); } }) }; } },
  });
  const call = () => route.GET(new Request(env.appUrl + "/r/report-slug/assets/image"), { params: Promise.resolve({ slug: "report-slug", assetId: "image" }) });
  const priorToken = process.env.HARNESS_BLOB_READ_WRITE_TOKEN;
  process.env.HARNESS_BLOB_READ_WRITE_TOKEN = "test-only-store";
  try {
    signedInUser = null;
    assert.equal((await call()).status, 404, "client cookie alone cannot view review-state artifacts");
    assert.equal(blobReads, 0);
    values.clear();
    signedInUser = "owner";
    assert.equal((await call()).status, 200, "owner session can preview without report cookie");
    signedInUser = null;
    row.report.status = "ready";
    assert.equal((await call()).status, 404);
    await access.grantAccess("report-slug");
    assert.equal((await call()).status, 200);
  } finally {
    if (priorToken === undefined) delete process.env.HARNESS_BLOB_READ_WRITE_TOKEN;
    else process.env.HARNESS_BLOB_READ_WRITE_TOKEN = priorToken;
  }
});

test.after(async () => { await database.close(); });
