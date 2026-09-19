import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq, sql } from "drizzle-orm";
import { loadSource } from "./helpers/load-source.mjs";

const schema = loadSource("src/lib/db/schema.ts");
const legal = loadSource("src/lib/legal.ts");
const client = new PGlite();
for (const file of readdirSync(new URL("../drizzle/", import.meta.url)).filter(f => f.endsWith(".sql")).sort())
  await client.exec(readFileSync(new URL(`../drizzle/${file}`, import.meta.url), "utf8"));
const db = drizzle(client, { schema });
const env = { appUrl: "https://walkthrough.example" };
const contracts = loadSource("src/lib/harness/oauth-contracts.ts", { "../env": { env } });
const oauth = loadSource("src/lib/harness/oauth.ts", {
  "server-only": {}, "../db": { db, ...schema }, "../legal": legal, "./oauth-contracts": contracts,
});
const errors = loadSource("src/lib/harness/errors.ts");
const auth = loadSource("src/lib/harness/auth.ts", {
  "../db": { db, ...schema }, "../db/schema": schema, "../legal": legal, "../env": { env }, "./errors": errors,
});
const resource = "https://walkthrough.example/mcp";
const verifier = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-._~";
const challenge = createHash("sha256").update(verifier).digest("base64url");
const digest = value => createHash("sha256").update(value).digest("hex");
const metadata = (name = "Test AI") => ({ client_name: name, redirect_uris: ["https://client.example/callback"], token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"] });
const authorization = clientId => ({ response_type: "code", client_id: clientId, redirect_uri: "https://client.example/callback", scope: "walkthrough:inspections", state: "opaque state &= preserved", code_challenge: challenge, code_challenge_method: "S256", resource });
const consent = { termsAccepted: true, termsVersion: legal.TERMS_VERSION };
async function reset() {
  await db.delete(schema.users); await db.delete(schema.oauthClients); await db.delete(schema.oauthRegistrationUsage);
  await db.insert(schema.users).values([{ id: "owner" }, { id: "other" }]);
}
async function issued(name = "Test AI") {
  const registered = await oauth.registerOAuthClient(metadata(name), "trusted-client-ip");
  const request = authorization(registered.client_id);
  const response = await oauth.issueAuthorizationCode("owner", request, consent);
  const redirect = new URL(response.redirectUrl);
  return { registered, request, redirect, code: redirect.searchParams.get("code") };
}
const exchange = item => ({ grant_type: "authorization_code", client_id: item.registered.client_id, code: item.code, redirect_uri: item.request.redirect_uri, code_verifier: verifier, resource });
const refresh = (item, token) => ({ grant_type: "refresh_token", client_id: item.registered.client_id, refresh_token: token, resource });
const expectOAuth = (operation, code) => assert.rejects(operation, e => e.error === code);

// Full production migrations and PostgreSQL statements, with no outbound calls.
test("OAuth authorization with PKCE issues hashed one-hour harness credentials bound to accepted terms", async () => {
  await reset(); const item = await issued();
  assert.equal(item.redirect.origin, "https://client.example");
  assert.equal(item.redirect.searchParams.get("state"), item.request.state);
  assert.match(item.code, /^wtc_[A-Za-z0-9_-]{43}$/);
  const validated = await oauth.validateAuthorizationRequest(item.request);
  assert.equal(validated.client.clientName, "Test AI");
  const tokens = await oauth.exchangeOAuthToken(exchange(item));
  assert.match(tokens.access_token, /^wth_[A-Za-z0-9_-]{43}$/);
  assert.match(tokens.refresh_token, /^wtr_[A-Za-z0-9_-]{43}$/);
  assert.equal(tokens.expires_in, 3600); assert.equal(tokens.token_type, "Bearer"); assert.equal(tokens.scope, "walkthrough:inspections");
  const [key] = await db.select().from(schema.harnessKeys);
  const [connection] = await db.select().from(schema.oauthConnections);
  const [code] = await db.select().from(schema.oauthCodes);
  const [refreshRow] = await db.select().from(schema.oauthRefreshTokens);
  assert.equal(key.tokenHash, digest(tokens.access_token));
  assert.equal(key.oauthConnectionId, connection.id); assert.equal(key.userId, "owner");
  assert.equal(key.termsVersion, legal.TERMS_VERSION); assert.ok(key.termsAcceptedAt);
  assert.ok(key.expiresAt.getTime() - Date.now() > 3500_000, `expires=${key.expiresAt.toISOString()} now=${new Date().toISOString()}`); assert.ok(key.expiresAt.getTime() - Date.now() <= 3600_000);
  assert.equal(connection.resource, resource); assert.equal(connection.scope, tokens.scope); assert.equal(connection.revokedAt, null);
  assert.equal(code.codeHash, digest(item.code)); assert.ok(code.usedAt); assert.equal(code.codeChallenge, challenge);
  assert.equal(refreshRow.tokenHash, digest(tokens.refresh_token)); assert.equal(refreshRow.accessKeyId, key.id);
  const persisted = JSON.stringify([key, connection, code, refreshRow]);
  for (const secret of [tokens.access_token, tokens.refresh_token, item.code, verifier]) assert.ok(!persisted.includes(secret));
});

test("authorization refuses unregistered redirect URLs, unsafe clients, missing PKCE/resource and absent terms consent", async () => {
  await reset(); const registered = await oauth.registerOAuthClient(metadata(), "trusted-client-ip");
  for (const change of [
    { redirect_uri: "https://attacker.example/callback" }, { code_challenge_method: "plain" },
    { code_challenge: "short" }, { resource: "https://other.example/mcp" }, { scope: "admin" },
  ]) await assert.rejects(() => oauth.validateAuthorizationRequest({ ...authorization(registered.client_id), ...change }));
  const missingResource = authorization(registered.client_id); delete missingResource.resource;
  await assert.rejects(() => oauth.validateAuthorizationRequest(missingResource));
  for (const invalidConsent of [{ termsAccepted: false, termsVersion: legal.TERMS_VERSION }, { termsAccepted: true, termsVersion: "old" }])
    await assert.rejects(() => oauth.issueAuthorizationCode("owner", authorization(registered.client_id), invalidConsent));
  assert.equal((await db.select().from(schema.oauthCodes)).length, 0);
  for (const redirect of ["javascript:alert(1)", "https://client.example/callback#fragment", "http://public-client.example/callback"])
    await assert.rejects(() => oauth.registerOAuthClient({ ...metadata(), redirect_uris: [redirect] }, "trusted-client-ip"));
});

test("wrong code verifier/client/redirect/resource does not consume or revoke a valid authorization", async () => {
  await reset(); const item = await issued();
  const another = await oauth.registerOAuthClient(metadata("Another AI"), "trusted-client-ip");
  for (const changed of [
    { code_verifier: "z".repeat(50) }, { client_id: another.client_id },
    { redirect_uri: "https://client.example/different" }, { resource: "https://other.example/mcp" },
  ]) await assert.rejects(() => oauth.exchangeOAuthToken({ ...exchange(item), ...changed }));
  assert.equal((await db.select().from(schema.oauthCodes))[0].usedAt, null);
  assert.equal((await db.select().from(schema.oauthConnections))[0].revokedAt, null);
  assert.equal((await db.select().from(schema.harnessKeys)).length, 0);
  assert.equal((await oauth.exchangeOAuthToken(exchange(item))).token_type, "Bearer");
});

test("authorization code expiry and parent revocation prevent token exchange", async () => {
  await reset(); const expired = await issued();
  await db.update(schema.oauthCodes).set({ expiresAt: new Date(0) }).where(eq(schema.oauthCodes.codeHash, digest(expired.code)));
  await expectOAuth(() => oauth.exchangeOAuthToken(exchange(expired)), "invalid_grant");
  const revoked = await issued("Revoked AI");
  const [codeRow] = await db.select().from(schema.oauthCodes).where(eq(schema.oauthCodes.codeHash, digest(revoked.code)));
  await db.update(schema.oauthConnections).set({ revokedAt: new Date() }).where(eq(schema.oauthConnections.id, codeRow.connectionId));
  await expectOAuth(() => oauth.exchangeOAuthToken(exchange(revoked)), "invalid_grant");
  assert.equal((await db.select().from(schema.harnessKeys)).length, 0);
});

test("concurrent code exchange is one-use and authentic replay revokes the token family", async () => {
  await reset(); const item = await issued();
  const outcomes = await Promise.allSettled([oauth.exchangeOAuthToken(exchange(item)), oauth.exchangeOAuthToken(exchange(item))]);
  assert.equal(outcomes.filter(o => o.status === "fulfilled").length, 1);
  assert.equal(outcomes.find(o => o.status === "rejected").reason.error, "invalid_grant");
  assert.equal((await db.select().from(schema.harnessKeys)).length, 1);
  assert.equal((await db.select().from(schema.oauthRefreshTokens)).length, 1);
  assert.ok((await db.select().from(schema.oauthConnections))[0].revokedAt);
  assert.ok((await db.select().from(schema.harnessKeys))[0].revokedAt);
});

test("a used authorization code still requires the correct verifier before replay can revoke its family", async () => {
  await reset(); const item = await issued();
  await oauth.exchangeOAuthToken(exchange(item));
  await expectOAuth(() => oauth.exchangeOAuthToken({ ...exchange(item), code_verifier: "z".repeat(50) }), "invalid_grant");
  assert.equal((await db.select().from(schema.oauthConnections))[0].revokedAt, null);
  assert.equal((await db.select().from(schema.harnessKeys))[0].revokedAt, null);
});

test("failed access-key insertion rolls back code consumption and all token rows", async () => {
  await reset(); const item = await issued();
  await client.exec("ALTER TABLE harness_key ADD CONSTRAINT test_reject_oauth CHECK (token_hash = 'never')");
  await assert.rejects(() => oauth.exchangeOAuthToken(exchange(item)));
  assert.equal((await db.select().from(schema.oauthCodes))[0].usedAt, null);
  assert.equal((await db.select().from(schema.harnessKeys)).length, 0);
  assert.equal((await db.select().from(schema.oauthRefreshTokens)).length, 0);
  await client.exec("ALTER TABLE harness_key DROP CONSTRAINT test_reject_oauth");
  assert.equal((await oauth.exchangeOAuthToken(exchange(item))).token_type, "Bearer");
});

test("refresh rotation issues one replacement and replay revokes the entire connection", async () => {
  await reset(); const item = await issued(); const first = await oauth.exchangeOAuthToken(exchange(item));
  const second = await oauth.exchangeOAuthToken(refresh(item, first.refresh_token));
  assert.notEqual(second.access_token, first.access_token); assert.notEqual(second.refresh_token, first.refresh_token);
  const rows = await db.select().from(schema.oauthRefreshTokens);
  assert.equal(rows.length, 2); assert.ok(rows.find(r => r.tokenHash === digest(first.refresh_token)).usedAt);
  await expectOAuth(() => oauth.exchangeOAuthToken(refresh(item, first.refresh_token)), "invalid_grant");
  assert.ok((await db.select().from(schema.oauthConnections))[0].revokedAt);
  assert.ok((await db.select().from(schema.harnessKeys)).every(k => k.revokedAt));
  await expectOAuth(() => oauth.exchangeOAuthToken(refresh(item, second.refresh_token)), "invalid_grant");
});

test("concurrent refresh grants rotate only once and revoke the family on authenticated replay", async () => {
  await reset(); const item = await issued(); const tokens = await oauth.exchangeOAuthToken(exchange(item));
  const outcomes = await Promise.allSettled([
    oauth.exchangeOAuthToken(refresh(item, tokens.refresh_token)),
    oauth.exchangeOAuthToken(refresh(item, tokens.refresh_token)),
  ]);
  assert.equal(outcomes.filter(o => o.status === "fulfilled").length, 1);
  assert.equal(outcomes.find(o => o.status === "rejected").reason.error, "invalid_grant");
  assert.equal((await db.select().from(schema.harnessKeys)).length, 2);
  assert.equal((await db.select().from(schema.oauthRefreshTokens)).length, 2);
  assert.ok((await db.select().from(schema.oauthConnections))[0].revokedAt);
});

test("refresh requests bind client/resource, expiry and current terms without consuming on mismatch", async () => {
  await reset(); const item = await issued(); const tokens = await oauth.exchangeOAuthToken(exchange(item));
  const another = await oauth.registerOAuthClient(metadata("Other client"), "trusted-client-ip");
  for (const change of [{ client_id: another.client_id }, { resource: "https://other.example/mcp" }])
    await assert.rejects(() => oauth.exchangeOAuthToken({ ...refresh(item, tokens.refresh_token), ...change }));
  assert.equal((await db.select().from(schema.oauthRefreshTokens))[0].usedAt, null);
  assert.equal((await db.select().from(schema.oauthConnections))[0].revokedAt, null);
  await db.update(schema.oauthRefreshTokens).set({ expiresAt: new Date(0) });
  await expectOAuth(() => oauth.exchangeOAuthToken(refresh(item, tokens.refresh_token)), "invalid_grant");
  await db.update(schema.oauthRefreshTokens).set({ expiresAt: new Date(Date.now() + 100000) });
  await db.update(schema.oauthConnections).set({ termsVersion: "old" });
  await assert.rejects(() => oauth.exchangeOAuthToken(refresh(item, tokens.refresh_token)));
});

test("revocation is client-bound, idempotent and prevents both refresh and access key reuse", async () => {
  await reset(); const item = await issued(); const tokens = await oauth.exchangeOAuthToken(exchange(item));
  const another = await oauth.registerOAuthClient(metadata("Other client"), "trusted-client-ip");
  await oauth.revokeOAuthToken({ token: tokens.refresh_token, client_id: another.client_id });
  assert.equal((await db.select().from(schema.oauthConnections))[0].revokedAt, null);
  await oauth.revokeOAuthToken({ token: tokens.refresh_token, client_id: item.registered.client_id });
  await oauth.revokeOAuthToken({ token: tokens.refresh_token, client_id: item.registered.client_id });
  assert.ok((await db.select().from(schema.oauthConnections))[0].revokedAt);
  assert.ok((await db.select().from(schema.harnessKeys)).every(k => k.revokedAt));
  await expectOAuth(() => oauth.exchangeOAuthToken(refresh(item, tokens.refresh_token)), "invalid_grant");
  await oauth.revokeOAuthToken({ token: "unknown-token", client_id: item.registered.client_id });
});

test("OAuth bearer tokens authenticate real API requests and parent revocation immediately blocks access", async () => {
  await reset(); const item = await issued(); const tokens = await oauth.exchangeOAuthToken(exchange(item));
  const request = new Request(resource, { headers: { Authorization: `Bearer ${tokens.access_token}` } });
  const principal = await auth.requireHarnessPrincipal(request);
  assert.equal(principal.userId, "owner"); assert.equal(principal.termsVersion, legal.TERMS_VERSION);
  await db.update(schema.oauthConnections).set({ revokedAt: new Date() });
  assert.equal((await db.select().from(schema.harnessKeys))[0].revokedAt, null, "test the parent check independently of child updates");
  await assert.rejects(() => auth.requireHarnessPrincipal(request), { status: 401 });
  await expectOAuth(() => oauth.exchangeOAuthToken(refresh(item, tokens.refresh_token)), "invalid_grant");
});

test("client registration quota is atomic per bucket and global", async () => {
  await reset();
  await Promise.all(Array.from({ length: 20 }, (_, i) => oauth.registerOAuthClient(metadata(`Client ${i}`), "trusted-client-ip")));
  await assert.rejects(() => oauth.registerOAuthClient(metadata("Over quota"), "trusted-client-ip"));
  assert.equal((await db.select().from(schema.oauthClients)).length, 20);
  assert.equal((await db.select().from(schema.oauthRegistrationUsage)).find(r => r.bucket === "global")?.count, 20, "blocked IP requests must not consume the global quota");
  assert.equal((await db.select().from(schema.oauthRegistrationUsage)).find(r => r.bucket === `ip:${digest("trusted-client-ip")}`)?.count, 20);
  await oauth.registerOAuthClient(metadata("Other IP"), "another-trusted-client-ip");
  // Saturate every existing global-style quota row independently of its label.
  await db.execute(sql`UPDATE oauth_registration_usage SET count = 1000 WHERE bucket = 'global'`);
  await assert.rejects(() => oauth.registerOAuthClient(metadata("Global quota"), "new-client-ip"));
  assert.equal((await db.select().from(schema.oauthClients)).length, 21);
});

test.after(() => client.close());
