import { z, ZodError } from "zod";
import type { HarnessPrincipal } from "./auth";
import { ApiError } from "./errors";
import { createInspectionSchema, finalizeInspectionSchema, publishInspectionSchema } from "./contracts";
import { oauthIssuer, OAUTH_SCOPE } from "./oauth-contracts";

/** Handshake-era Streamable HTTP, intentionally without server sessions or SSE. */
export const MCP_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"] as const;
export const MCP_MAX_ARTIFACT_BYTES = 3 * 1024 * 1024;
export const MCP_MAX_REQUEST_BYTES = 4_250_000;
const identifier = z.string().min(1).max(160).regex(/^[A-Za-z0-9_-]+$/);
const getSchema = z.object({ inspectionId: identifier }).strict();
const uploadSchema = z.object({
  inspectionId: identifier,
  artifactKey: z.string().min(1).max(80).regex(/^[A-Za-z0-9_-]+$/),
  contentType: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
  dataBase64: z.string().min(4).max(4 * Math.ceil(MCP_MAX_ARTIFACT_BYTES / 3)),
}).strict();
const finalizeSchema = z.object({ inspectionId: identifier, result: finalizeInspectionSchema }).strict();
const publishSchema = publishInspectionSchema.extend({ inspectionId: identifier }).strict();

const definitions = [
  {
    name: "walkthrough_create_inspection", title: "Create Walkthrough inspection",
    description: "Create a private inspection draft from metadata and a manifest of finished images/PDFs. Process the video, transcription, screenshots, analysis and document rendering in your own harness first. Never send source audio/video. Reuse idempotencyKey on retries.",
    schema: createInspectionSchema, readOnly: false, idempotent: true,
  },
  {
    name: "walkthrough_get_inspection", title: "Get Walkthrough inspection",
    description: "Read an inspection owned by the connected account, including upload state, review URL and publication state.",
    schema: getSchema, readOnly: true, idempotent: true,
  },
  {
    name: "walkthrough_upload_artifact", title: "Upload finished inspection artifact",
    description: "Store one already-created JPEG, PNG, WebP or PDF from the draft manifest. Supply canonical padded base64, at most 3 MiB decoded. Do not send source video/audio, URLs or filesystem paths. Use the REST binary upload when base64 cannot be sent efficiently by your harness. No processing is performed here.",
    schema: uploadSchema, readOnly: false, idempotent: true,
  },
  {
    name: "walkthrough_finalize_inspection", title: "Save inspection result for review",
    description: "Validate and save the transcript, findings and artifact references produced in your harness. Required manifest files must already be uploaded. This prepares a private review result; it does not publish or transcribe/render anything.",
    schema: finalizeSchema, readOnly: false, idempotent: true,
  },
  {
    name: "walkthrough_publish_inspection", title: "Publish inspection report",
    description: "Publish the reviewed inspection and return its sharing link. Call only when the user has approved publication of this specific finished result. Set approved:true to attest that approval. Anyone given the returned sharing credentials may view the report.",
    schema: publishSchema, readOnly: false, idempotent: true,
  },
] as const;

export function mcpTools(protocolVersion: string = MCP_PROTOCOL_VERSIONS[0]) {
  return definitions.map(({ schema, readOnly, idempotent, ...definition }) => ({
    ...definition,
    inputSchema: z.toJSONSchema(schema, { target: "draft-7", io: "input" }),
    ...(protocolVersion === "2025-03-26" ? {} : { outputSchema: { type: "object", properties: { inspection: { type: "object", additionalProperties: true } }, required: ["inspection"], additionalProperties: false } }),
    annotations: { readOnlyHint: readOnly, destructiveHint: false, idempotentHint: idempotent, openWorldHint: false },
    securitySchemes: [{ type: "oauth2", scopes: [OAUTH_SCOPE] }],
  }));
}

export type McpDependencies = {
  authenticate: (request: Request) => Promise<HarnessPrincipal>;
  readJson: (request: Request, maxBytes: number) => Promise<unknown>;
  allowedOrigins: () => string[];
  services: {
    createInspection: (principal: HarnessPrincipal, input: unknown) => Promise<unknown>;
    getInspection: (principal: HarnessPrincipal, id: string) => Promise<unknown>;
    uploadArtifact: (principal: HarnessPrincipal, id: string, key: string, bytes: Uint8Array, contentType: string) => Promise<unknown>;
    finalizeInspection: (principal: HarnessPrincipal, id: string, input: unknown) => Promise<unknown>;
    publishInspection: (principal: HarnessPrincipal, id: string, input: unknown) => Promise<unknown>;
  };
};

function rpcError(id: string | number | null, code: number, message: string, status = 200, data?: unknown) {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (status === 401) headers["WWW-Authenticate"] = `Bearer realm="Walkthrough", resource_metadata="${oauthIssuer()}/.well-known/oauth-protected-resource/mcp", scope="${OAUTH_SCOPE}"`;
  if (status === 429) headers["Retry-After"] = "3600";
  return Response.json({ jsonrpc: "2.0", id, error: { code, message, ...(data === undefined ? {} : { data }) } }, { status, headers });
}

function result(id: string | number, value: unknown) {
  return Response.json({ jsonrpc: "2.0", id, result: value }, { headers: { "Cache-Control": "no-store" } });
}

function publicFailure(error: unknown) {
  if (error instanceof ApiError) return { code: error.code, message: error.message };
  if (error instanceof ZodError) return { code: "invalid_input", message: "Check the tool arguments.", issues: error.issues.map(issue => ({ path: issue.path.join("."), message: issue.message })) };
  return { code: "internal_error", message: "Walkthrough could not finish this request. Retry with the same idempotency key." };
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function accepts(header: string | null, mime: string) {
  return (header ?? "").split(",").some(part => {
    const [type, ...parameters] = part.trim().toLowerCase().split(";");
    const quality = parameters.find(parameter => parameter.trim().startsWith("q="));
    return type === mime && (!quality || Number(quality.trim().slice(2)) > 0);
  });
}

export function decodeArtifactBase64(encoded: string): Uint8Array {
  if (encoded.length > 4 * Math.ceil(MCP_MAX_ARTIFACT_BYTES / 3)) throw new ApiError(413, "artifact_too_large", "An artifact must be at most 3 MiB.");
  if (!encoded || encoded.length % 4 !== 0 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    throw new ApiError(422, "invalid_base64", "Send canonical padded base64 without a data URL prefix.");
  }
  const bytes = Buffer.from(encoded, "base64");
  if (bytes.byteLength > MCP_MAX_ARTIFACT_BYTES) throw new ApiError(413, "artifact_too_large", "An artifact must be at most 3 MiB.");
  if (bytes.toString("base64") !== encoded) throw new ApiError(422, "invalid_base64", "Send canonical padded base64.");
  return bytes;
}

/** Auth and scope are checked on every POST, including tool discovery. No local-file access is implied. */
export function createMcpHandler(dependencies: McpDependencies) {
  return async function handle(request: Request): Promise<Response> {
    let id: string | number | null = null;
    try {
      const origin = request.headers.get("origin");
      if (origin && !dependencies.allowedOrigins().includes(origin)) return rpcError(null, -32000, "Origin is not allowed.", 403);
      const principal = await dependencies.authenticate(request);
      if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST", "Cache-Control": "no-store" } });
      if (!accepts(request.headers.get("accept"), "application/json") || !accepts(request.headers.get("accept"), "text/event-stream")) {
        return rpcError(null, -32600, "Accept must include application/json and text/event-stream.", 406);
      }
      const version = request.headers.get("mcp-protocol-version");
      if (version && !MCP_PROTOCOL_VERSIONS.some(supported => supported === version)) return rpcError(null, -32600, "Unsupported MCP-Protocol-Version.", 400);
      // The HTTP specification assigns this baseline when no version header is supplied.
      const activeVersion = version ?? "2025-03-26";
      const body = await dependencies.readJson(request, MCP_MAX_REQUEST_BYTES);
      if (!object(body) || body.jsonrpc !== "2.0" || typeof body.method !== "string" || (body.params !== undefined && !object(body.params))) {
        return rpcError(null, -32600, "Send a single JSON-RPC 2.0 request or notification.", 400);
      }
      if (!Object.hasOwn(body, "id")) {
        if (!body.method.startsWith("notifications/")) return rpcError(null, -32600, "Only notification methods may omit id.", 400);
        return new Response(null, { status: 202, headers: { "Cache-Control": "no-store" } });
      }
      if (!(typeof body.id === "string" || (typeof body.id === "number" && Number.isSafeInteger(body.id)))) return rpcError(null, -32600, "Request id must be a string or safe integer.", 400);
      id = body.id;
      if (body.method === "initialize") {
        const parsed = z.object({ protocolVersion: z.string(), capabilities: z.object({}).passthrough(), clientInfo: z.object({ name: z.string(), version: z.string() }).passthrough() }).passthrough().safeParse(body.params);
        if (!parsed.success) return rpcError(id, -32602, "initialize requires protocolVersion, capabilities and clientInfo.");
        const selected = MCP_PROTOCOL_VERSIONS.find(supported => supported === parsed.data.protocolVersion) ?? MCP_PROTOCOL_VERSIONS[0];
        return result(id, { protocolVersion: selected, capabilities: { tools: { listChanged: false } }, serverInfo: { name: "walkthrough", version: "1.0.0" }, instructions: "Process source video and create evidence in your harness. Only finished image/PDF artifacts and structured results are accepted. Create draft, upload manifest files, finalize for private review, then publish only when the user approves that result. Authenticate with OAuth authorization-code + S256 PKCE or a configured API key. This server has no source-video processing, filesystem access or provider file-reference ingestion." });
      }
      if (body.method === "ping") return result(id, {});
      if (body.method === "tools/list") {
        if (object(body.params) && body.params.cursor !== undefined) return rpcError(id, -32602, "This server returns all tools in one page; omit cursor.");
        return result(id, { tools: mcpTools(activeVersion) });
      }
      if (body.method !== "tools/call") return rpcError(id, -32601, "Method not found.");
      if (!object(body.params) || typeof body.params.name !== "string") return rpcError(id, -32602, "tools/call requires a tool name.");
      const toolName = body.params.name;
      const definition = definitions.find(tool => tool.name === toolName);
      if (!definition) return rpcError(id, -32602, "Unknown tool.");
      if (body.params.arguments !== undefined && !object(body.params.arguments)) return rpcError(id, -32602, "Tool arguments must be an object.");
      const parsed = definition.schema.safeParse(body.params.arguments ?? {});
      if (!parsed.success) return result(id, { content: [{ type: "text", text: JSON.stringify(publicFailure(parsed.error)) }], isError: true });
      try {
        const services = dependencies.services;
        let inspection: unknown;
        switch (definition.name) {
          case "walkthrough_create_inspection": inspection = await services.createInspection(principal, parsed.data); break;
          case "walkthrough_get_inspection": { const args = getSchema.parse(parsed.data); inspection = await services.getInspection(principal, args.inspectionId); break; }
          case "walkthrough_upload_artifact": { const args = uploadSchema.parse(parsed.data); inspection = await services.uploadArtifact(principal, args.inspectionId, args.artifactKey, decodeArtifactBase64(args.dataBase64), args.contentType); break; }
          case "walkthrough_finalize_inspection": { const args = finalizeSchema.parse(parsed.data); inspection = await services.finalizeInspection(principal, args.inspectionId, args.result); break; }
          case "walkthrough_publish_inspection": { const args = publishSchema.parse(parsed.data); inspection = await services.publishInspection(principal, args.inspectionId, { approved: args.approved }); break; }
        }
        return result(id, { content: [{ type: "text", text: JSON.stringify(inspection) }], ...(activeVersion === "2025-03-26" ? {} : { structuredContent: { inspection } }), isError: false });
      } catch (error) {
        return result(id, { content: [{ type: "text", text: JSON.stringify(publicFailure(error)) }], isError: true });
      }
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 500;
      const code = error instanceof ApiError && error.code === "invalid_json" ? -32700 : -32000;
      return rpcError(id, code, publicFailure(error).message, status);
    }
  };
}
