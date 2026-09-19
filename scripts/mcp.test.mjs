import assert from "node:assert/strict";
import test from "node:test";
import { loadSource } from "./helpers/load-source.mjs";

const dbSchema = loadSource("src/lib/db/schema.ts");
const domain = loadSource("src/lib/domain.ts");
const contracts = loadSource("src/lib/harness/contracts.ts", { "../db/schema": dbSchema, "../domain": domain });
const errors = loadSource("src/lib/harness/errors.ts");
const { ApiError } = errors;
const http = loadSource("src/lib/harness/http.ts", { "./auth": {}, "./errors": errors, "../env": { env: { appUrl: "https://walkthrough.test" } } });
const oauthContracts = loadSource("src/lib/harness/oauth-contracts.ts", { "../env": { env: { appUrl: "https://walkthrough.test" } } });
const mcp = loadSource("src/lib/harness/mcp.ts", { "./contracts": contracts, "./errors": errors, "./oauth-contracts": oauthContracts });
const principal = { userId: "owner", keyId: "key", termsVersion: "v1", termsAcceptedAt: new Date() };
const create = {
  idempotencyKey: "retry_key_123", property: { address: "Test fixture" },
  harness: { name: "test", sourceSha256: "a".repeat(64), durationSec: 10 }, artifacts: [],
};
const calls = [];
const services = Object.fromEntries(["createInspection", "getInspection", "uploadArtifact", "finalizeInspection", "publishInspection"].map(name => [name, async (...args) => {
  calls.push({ name, args });
  if (args[1] === "someone_elses_report") throw new ApiError(404, "not_found", "Inspection not found.");
  if (args[1] === "provider_failure") throw new Error("SQL_PASSWORD=secret storage-provider-token");
  return { id: "inspection", reportId: "report", status: "draft", reviewUrl: "https://walkthrough.test/review", shareUrl: null, password: null, artifacts: [] };
}]));
const handler = mcp.createMcpHandler({
  authenticate: async request => {
    if (request.headers.get("authorization") !== "Bearer test-key") throw new ApiError(401, "unauthorized", "Connect your API key.");
    return principal;
  },
  readJson: http.readJsonBounded, allowedOrigins: () => ["https://walkthrough.test"], services,
});
function request(message, overrides = {}) {
  return new Request("https://walkthrough.test/mcp", {
    method: "POST", body: JSON.stringify(message), ...overrides,
    headers: { Authorization: "Bearer test-key", Accept: "application/json, text/event-stream", "Content-Type": "application/json", ...overrides.headers },
  });
}
const rpc = (method, params, id = 1) => ({ jsonrpc: "2.0", id, method, ...(params === undefined ? {} : { params }) });

test("initialize negotiates supported versions and advertises OAuth without media processing", async () => {
  for (const version of [...mcp.MCP_PROTOCOL_VERSIONS, "2099-01-01"]) {
    const response = await handler(request(rpc("initialize", { protocolVersion: version, capabilities: {}, clientInfo: { name: "test", version: "1" } })));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("mcp-session-id"), null);
    const { result } = await response.json();
    assert.equal(result.protocolVersion, version === "2099-01-01" ? "2025-11-25" : version);
    assert.deepEqual(result.capabilities, { tools: { listChanged: false } });
    assert.match(result.instructions, /OAuth authorization-code/);
  }
  const missing = await (await handler(request(rpc("initialize", {})))).json();
  assert.equal(missing.error.code, -32602);
});

test("every tool and discovery call authenticates before accessing services", async () => {
  calls.length = 0;
  for (const method of ["initialize", "tools/list", "tools/call"]) {
    const response = await handler(request(rpc(method, { name: "walkthrough_create_inspection", arguments: create }), { headers: { Authorization: "" } }));
    assert.equal(response.status, 401);
    assert.match(response.headers.get("www-authenticate"), /Bearer/);
  }
  assert.equal(calls.length, 0);
  const response = await handler(request(rpc("tools/call", { name: "walkthrough_create_inspection", arguments: create })));
  assert.equal((await response.json()).result.isError, false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].args[0], principal);
});

test("origin checks are explicit and reject DNS rebinding origins", async () => {
  for (const origin of ["https://attacker.test", "null", "https://walkthrough.test.attacker.test", "http://walkthrough.test"]) {
    assert.equal((await handler(request(rpc("ping"), { headers: { Origin: origin } }))).status, 403);
  }
  assert.equal((await handler(request(rpc("ping"), { headers: { Origin: "https://walkthrough.test" } }))).status, 200);
});

test("transport rejects unsupported headers, batches, invalid IDs and malformed JSON", async () => {
  assert.equal((await handler(request(rpc("ping"), { headers: { "MCP-Protocol-Version": "2026-07-28" } }))).status, 400);
  assert.equal((await handler(request(rpc("ping"), { headers: { Accept: "application/json" } }))).status, 406);
  assert.equal((await handler(request(rpc("ping"), { headers: { Accept: "application/json;q=0, text/event-stream" } }))).status, 406);
  assert.equal((await handler(request(rpc("ping"), { headers: { "Content-Type": "text/plain" } }))).status, 415);
  for (const value of [[rpc("ping")], rpc("ping", {}, null), { jsonrpc: "2.0", id: 1, result: {} }, rpc("ping", [])]) {
    const response = await handler(request(value));
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, -32600);
  }
  const malformed = await handler(request({}, { body: "{" }));
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error.code, -32700);
  assert.equal((await handler(request(rpc("ping"), { headers: { "Content-Length": String(mcp.MCP_MAX_REQUEST_BYTES + 1) } }))).status, 413);
});

test("notifications return empty 202 and cannot mutate; GET and DELETE return 405", async () => {
  calls.length = 0;
  const response = await handler(request({ jsonrpc: "2.0", method: "notifications/initialized" }));
  assert.equal(response.status, 202);
  assert.equal(await response.text(), "");
  assert.equal((await handler(request({ jsonrpc: "2.0", method: "tools/call", params: { name: "walkthrough_create_inspection", arguments: create } }))).status, 400);
  assert.equal(calls.length, 0);
  for (const method of ["GET", "DELETE"]) {
    const rejected = await handler(new Request("https://walkthrough.test/mcp", { method, headers: { Authorization: "Bearer test-key" } }));
    assert.equal(rejected.status, 405);
    assert.equal(rejected.headers.get("allow"), "POST");
  }
});

test("tool schemas derive from actual input contracts, retain hashes and require publication approval", async () => {
  const { result } = await (await handler(request(rpc("tools/list")))).json();
  assert.equal(result.tools.length, 5);
  const createTool = result.tools.find(tool => tool.name === "walkthrough_create_inspection");
  assert.match(createTool.inputSchema.properties.harness.properties.sourceSha256.pattern, /64/);
  assert.equal(createTool.inputSchema.additionalProperties, false);
  const publish = result.tools.find(tool => tool.name === "walkthrough_publish_inspection");
  assert.equal(publish.inputSchema.properties.approved.const, true);
  assert.equal(publish.annotations.readOnlyHint, false);
  assert.equal(result.tools.find(tool => tool.name === "walkthrough_get_inspection").annotations.readOnlyHint, true);
  for (const approved of [undefined, false]) {
    const denied = await handler(request(rpc("tools/call", { name: publish.name, arguments: { inspectionId: "inspection", approved } })));
    assert.equal((await denied.json()).result.isError, true);
  }
});

test("March 2025 responses omit later structured-result extensions", async () => {
  for (const version of [undefined, ...mcp.MCP_PROTOCOL_VERSIONS]) {
    const headers = version ? { "MCP-Protocol-Version": version } : {};
    const listed = await (await handler(request(rpc("tools/list"), { headers }))).json();
    const called = await (await handler(request(rpc("tools/call", { name: "walkthrough_get_inspection", arguments: { inspectionId: "inspection" } }), { headers }))).json();
    const modern = version !== undefined && version !== "2025-03-26";
    assert.equal(Object.hasOwn(listed.result.tools[0], "outputSchema"), modern);
    assert.equal(Object.hasOwn(called.result, "structuredContent"), modern);
    assert.equal(JSON.parse(called.result.content[0].text).id, "inspection");
  }
});

test("finished binary data is decoded canonically and sent with the authenticated principal", async () => {
  calls.length = 0;
  const bytes = Buffer.from("%PDF-1.7\nfixture");
  const response = await handler(request(rpc("tools/call", { name: "walkthrough_upload_artifact", arguments: { inspectionId: "inspection", artifactKey: "pdf", contentType: "application/pdf", dataBase64: bytes.toString("base64") } })));
  assert.equal((await response.json()).result.isError, false);
  assert.equal(calls[0].name, "uploadArtifact");
  assert.equal(calls[0].args[0], principal);
  assert.deepEqual(calls[0].args[3], bytes);
  for (const invalid of ["", "a", "YQ", "Y Q==", "YR==", "data:image/png;base64,YQ=="]) assert.throws(() => mcp.decodeArtifactBase64(invalid), /base64/);
  assert.throws(() => mcp.decodeArtifactBase64("A".repeat(4 * Math.ceil(mcp.MCP_MAX_ARTIFACT_BYTES / 3) + 4)), /3 MiB/);
  assert.equal(mcp.decodeArtifactBase64(Buffer.alloc(mcp.MCP_MAX_ARTIFACT_BYTES).toString("base64")).byteLength, mcp.MCP_MAX_ARTIFACT_BYTES);
  const video = await (await handler(request(rpc("tools/call", { name: "walkthrough_upload_artifact", arguments: { inspectionId: "inspection", artifactKey: "video", contentType: "video/mp4", dataBase64: "YQ==" } })))).json();
  assert.equal(video.result.isError, true);
});

test("ownership errors are tool errors and private provider failures stay redacted", async () => {
  const missing = await (await handler(request(rpc("tools/call", { name: "walkthrough_get_inspection", arguments: { inspectionId: "someone_elses_report" } })))).json();
  assert.equal(missing.result.isError, true);
  assert.match(missing.result.content[0].text, /not_found/);
  const failed = await (await handler(request(rpc("tools/call", { name: "walkthrough_get_inspection", arguments: { inspectionId: "provider_failure" } })))).json();
  assert.equal(failed.result.isError, true);
  assert.doesNotMatch(JSON.stringify(failed), /secret|SQL_PASSWORD|storage-provider-token/);
});

test("public OpenAPI and capability discovery are truthful and use configured origins", async () => {
  const env = { env: { appUrl: "https://walkthrough.test" } };
  const dependencies = { "@/lib/env": env, "@/lib/harness/contracts": contracts, "@/lib/harness/mcp": mcp };
  const openapi = loadSource("src/app/api/v1/openapi/route.ts", dependencies);
  const capabilities = loadSource("src/app/api/v1/capabilities/route.ts", dependencies);
  const spec = await openapi.GET().json();
  assert.equal(spec.openapi, "3.1.0");
  assert.equal(spec.components.securitySchemes.HarnessKey.scheme, "bearer");
  assert.ok(spec.paths["/api/v1/inspections/{id}/result"].put);
  assert.equal(spec.components.schemas.PublishInspection.properties.approved.const, true);
  assert.equal(spec.components.schemas.CreateInspection.properties.artifacts.maxItems, contracts.MAX_ARTIFACTS);
  const caps = await capabilities.GET().json();
  assert.equal(caps.authentication.oauth, true);
  assert.equal(caps.accepts.sourceVideo, false);
  assert.equal(caps.accepts.remoteFileUrls, false);
  assert.equal(caps.mcp.providerFileReferences, false);
  assert.equal(caps.endpoints.mcp, "https://walkthrough.test/mcp");
});
