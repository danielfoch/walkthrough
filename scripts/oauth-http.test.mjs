import assert from "node:assert/strict";
import test from "node:test";
import { loadSource } from "./helpers/load-source.mjs";

const env = { env: { appUrl: "https://walkthrough.test" } };
const contracts = loadSource("src/lib/harness/oauth-contracts.ts", { "../env": env });
const errors = loadSource("src/lib/harness/errors.ts");
const http = loadSource("src/lib/harness/http.ts", { "./auth": {}, "./errors": errors, "../env": env });
const oauthHttp = loadSource("src/lib/harness/oauth-http.ts", { "./http": http, "./oauth-contracts": contracts });
const form = (body, headers = {}) => new Request("https://walkthrough.test/api/oauth/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", ...headers }, body });

test("OAuth discovery binds all endpoints and advertised scope to configured origin", async () => {
  const auth = loadSource("src/app/.well-known/oauth-authorization-server/route.ts", { "@/lib/harness/oauth-contracts": contracts });
  const resource = loadSource("src/app/.well-known/oauth-protected-resource/route.ts", { "@/lib/harness/oauth-contracts": contracts });
  const response = auth.GET();
  assert.equal(response.headers.get("access-control-allow-origin"), "*");
  const metadata = await response.json();
  assert.equal(metadata.issuer, "https://walkthrough.test");
  assert.equal(metadata.registration_endpoint, "https://walkthrough.test/api/oauth/register");
  assert.deepEqual(metadata.token_endpoint_auth_methods_supported, ["none"]);
  assert.deepEqual(metadata.code_challenge_methods_supported, ["S256"]);
  assert.equal(metadata.client_id_metadata_document_supported, false);
  const protectedMetadata = await resource.GET().json();
  assert.equal(protectedMetadata.resource, "https://walkthrough.test/mcp");
  assert.deepEqual(protectedMetadata.scopes_supported, ["walkthrough:inspections"]);
});

test("OAuth forms reject duplicates, confidential auth, wrong encodings and oversized bodies", async () => {
  assert.deepEqual({ ...await oauthHttp.readOAuthForm(form("grant_type=refresh_token&client_id=test&resource=https%3A%2F%2Fwalkthrough.test%2Fmcp&refresh_token=secret")) }, { grant_type: "refresh_token", client_id: "test", resource: "https://walkthrough.test/mcp", refresh_token: "secret" });
  for (const request of [form("resource=a&resource=b"), form("token=test", { Authorization: "Basic ignored" }), form("{}", { "Content-Type": "application/json" }), form("a=" + "a".repeat(16_384))]) {
    await assert.rejects(oauthHttp.readOAuthForm(request));
  }
});

test("OAuth routes use bounded parsers, return standard errors, no-store token JSON and empty revocation", async () => {
  const received = [];
  const services = {
    exchangeOAuthToken: async raw => { received.push(raw); return { access_token: "fixture", token_type: "Bearer", expires_in: 3600 }; },
    registerOAuthClient: async (raw, bucket) => { received.push([raw, bucket]); return { client_id: "fixture" }; },
    revokeOAuthToken: async raw => { received.push(raw); },
  };
  const dependencies = { "@/lib/harness/oauth": services, "@/lib/harness/oauth-http": oauthHttp };
  const tokenRoute = loadSource("src/app/api/oauth/token/route.ts", dependencies);
  const registerRoute = loadSource("src/app/api/oauth/register/route.ts", dependencies);
  const revokeRoute = loadSource("src/app/api/oauth/revoke/route.ts", dependencies);
  const token = await tokenRoute.POST(form("grant_type=refresh_token&client_id=test&refresh_token=fake&resource=https%3A%2F%2Fwalkthrough.test%2Fmcp"));
  assert.equal(token.status, 200);
  assert.equal(token.headers.get("cache-control"), "no-store");
  assert.equal(token.headers.get("pragma"), "no-cache");
  assert.equal((await token.json()).access_token, "fixture");
  const registration = await registerRoute.POST(new Request("https://walkthrough.test/api/oauth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ redirect_uris: ["https://client.test/callback"] }) }));
  assert.equal(registration.status, 201);
  const revoked = await revokeRoute.POST(form("client_id=test&token=fake"));
  assert.equal(revoked.status, 200);
  assert.equal(await revoked.text(), "");
  const malformed = await tokenRoute.POST(form("resource=a&resource=b"));
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error, "invalid_request");
  const denied = await oauthHttp.oauthRoute(async () => { throw new contracts.OAuthError("invalid_grant", "Expired."); });
  assert.deepEqual(await denied.json(), { error: "invalid_grant", error_description: "Expired." });
  const crash = await oauthHttp.oauthRoute(async () => { throw new Error("SQL credential=secret"); });
  assert.equal(crash.status, 500);
  assert.doesNotMatch(await crash.text(), /credential|secret|SQL/);
  assert.equal(tokenRoute.OPTIONS().status, 204);
});

test("untrusted forwarded IP headers cannot create independent DCR buckets", () => {
  const old = process.env.VERCEL;
  try {
    delete process.env.VERCEL;
    assert.equal(oauthHttp.registrationRateBucket(form("", { "x-forwarded-for": "1.2.3.4", "x-vercel-forwarded-for": "5.6.7.8" })), "deployment-shared");
    process.env.VERCEL = "1";
    assert.equal(oauthHttp.registrationRateBucket(form("", { "x-vercel-forwarded-for": "1.2.3.4, 5.6.7.8" })), "1.2.3.4");
  } finally { if (old === undefined) delete process.env.VERCEL; else process.env.VERCEL = old; }
});
