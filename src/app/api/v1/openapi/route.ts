import { z } from "zod";
import { env } from "@/lib/env";
import { createInspectionSchema, finalizeInspectionSchema, publishInspectionSchema, MAX_ARTIFACT_BYTES } from "@/lib/harness/contracts";

const json = (schema: z.ZodType) => z.toJSONSchema(schema, { target: "draft-2020-12", io: "input" });
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const response = { description: "Inspection state and URLs", content: { "application/json": { schema: ref("Inspection") } } };
const errors = Object.fromEntries([400, 401, 403, 404, 409, 413, 415, 422, 429, 500, 503].map(status => [String(status), {
  description: ({ 400: "Malformed request", 401: "Missing, expired or revoked key", 403: "Current terms must be accepted", 404: "Inspection not found or not owned by this account", 409: "State, idempotency or artifact conflict", 413: "Payload too large", 415: "Unsupported content type", 422: "Payload or evidence validation failed", 429: "Account rate limit", 500: "Server failure; retry with the same idempotency key", 503: "Private artifact storage is unavailable; retry the same artifact" } as Record<number, string>)[status],
  content: { "application/json": { schema: ref("Error") } },
}]));
const inspectionParameter = { name: "id", in: "path", required: true, schema: { type: "string" }, description: "Inspection ID returned by create" };
const body = (name: string) => ({ required: true, content: { "application/json": { schema: ref(name) } } });

export function GET() {
  return Response.json({
    openapi: "3.1.0",
    info: {
      title: "Walkthrough Harness API", version: "1.0.0",
      description: "Publish inspection results created in the user's agent harness. Source video/audio is never accepted on these endpoints. The harness performs transcription, screenshots, analysis and any PDF rendering. Authenticate with a dashboard API key or an OAuth access token issued with S256 PKCE for this origin's /mcp resource. Zod input schemas are generated below; cross-field constraints (unique keys, matching MIME/kind, total bytes, timestamp order/duration and evidence references) are additionally checked by the server. Finalization produces a private review result; publication requires approved:true after approval of that result.",
    },
    servers: [{ url: new URL(env.appUrl).origin }],
    security: [{ HarnessKey: [] }, { HarnessOAuth: ["walkthrough:inspections"] }],
    paths: {
      "/api/v1/capabilities": { get: { operationId: "getHarnessCapabilities", summary: "Read server limits and harness requirements", security: [], responses: { "200": { description: "Capability declarations", content: { "application/json": { schema: { type: "object" } } } } } } },
      "/api/v1/inspections": { post: { operationId: "createInspection", summary: "Create a private inspection draft", description: "Use the same body idempotencyKey on retries. Declare every finished image/PDF before uploading it.", requestBody: body("CreateInspection"), responses: { "201": response, "200": response, ...errors } } },
      "/api/v1/inspections/{id}": { get: { operationId: "getInspection", summary: "Read this account's inspection state", parameters: [inspectionParameter], responses: { "200": response, ...errors } } },
      "/api/v1/inspections/{id}/artifacts/{key}": { put: {
        operationId: "uploadArtifact", summary: "Upload one finished manifest artifact", description: `Send raw bytes, maximum ${MAX_ARTIFACT_BYTES}. SHA-256, byte length, content type and signature must match the declared manifest. No multipart encoding, video, audio or URL imports.`,
        parameters: [inspectionParameter, { name: "key", in: "path", required: true, schema: { type: "string", pattern: "^[A-Za-z0-9_-]{1,80}$" } }],
        requestBody: { required: true, content: Object.fromEntries(["image/jpeg", "image/png", "image/webp", "application/pdf"].map(mime => [mime, { schema: { type: "string", format: "binary" } }])) },
        responses: { "200": { description: "Artifact upload confirmation", content: { "application/json": { schema: ref("UploadedArtifact") } } }, ...errors },
      } },
      "/api/v1/inspections/{id}/result": { put: { operationId: "finalizeInspection", summary: "Save the harness-generated result for private review", description: "All timestamps use seconds. All declared artifacts must be uploaded. Every evidence key must exist and correspond to an appropriate artifact. Missing views, inaudible audio, absent screenshots or an omitted PDF must be described honestly in scopeNotes.", parameters: [inspectionParameter], requestBody: body("FinalizeInspection"), responses: { "200": response, ...errors } } },
      "/api/v1/inspections/{id}/publish": { post: { operationId: "publishInspection", summary: "Publish the approved inspection", parameters: [inspectionParameter], requestBody: body("PublishInspection"), responses: { "200": response, ...errors } } },
    },
    components: {
      securitySchemes: {
        HarnessKey: { type: "http", scheme: "bearer", bearerFormat: "Walkthrough API key", description: "Authorization: Bearer wth_…; create or revoke a key in Dashboard → AI connections. Never place keys in URL query strings." },
        HarnessOAuth: { type: "oauth2", description: "Public-client authorization code + S256 PKCE. Include resource=<origin>/mcp in authorization and token requests. Discovery and dynamic client registration are available.", flows: { authorizationCode: { authorizationUrl: `${new URL(env.appUrl).origin}/oauth/authorize`, tokenUrl: `${new URL(env.appUrl).origin}/api/oauth/token`, refreshUrl: `${new URL(env.appUrl).origin}/api/oauth/token`, scopes: { "walkthrough:inspections": "Create, review and publish the connected user's harness-prepared inspection reports" } } } },
      },
      schemas: {
        CreateInspection: json(createInspectionSchema), FinalizeInspection: json(finalizeInspectionSchema), PublishInspection: json(publishInspectionSchema),
        UploadedArtifact: { type: "object", required: ["key", "uploaded", "mediaUrl"], properties: { key: { type: "string" }, uploaded: { const: true }, mediaUrl: { type: "string", format: "uri" } } },
        Inspection: {
          type: "object", required: ["id", "reportId", "status", "reviewUrl", "shareUrl", "password", "artifacts"],
          properties: {
            id: { type: "string" }, reportId: { type: "string" }, status: { type: "string" }, reviewUrl: { type: "string", format: "uri" },
            shareUrl: { type: ["string", "null"] }, password: { type: ["string", "null"] }, source: { const: "harness" },
            renderedArtifactUrl: { type: ["string", "null"] }, harness: { type: "object" }, processing: { type: ["object", "null"] },
            artifacts: {
              type: "array", items: {
                type: "object", required: ["key", "kind", "uploaded", "uploadUrl", "mediaUrl"],
                properties: {
                  key: { type: "string" }, kind: { enum: ["image", "pdf"] }, uploaded: { type: "boolean" },
                  uploadUrl: { type: "string" }, mediaUrl: { type: ["string", "null"] },
                  contentType: { type: "string" }, byteLength: { type: "integer" }, sha256: { type: "string" },
                },
              },
            },
          },
        },
        Error: {
          type: "object", required: ["error"], properties: {
            error: {
              type: "object", required: ["code", "message"], properties: {
                code: { type: "string" }, message: { type: "string" }, issues: { type: "array", items: { type: "object" } },
              },
            },
          },
        },
      },
    },
  }, { headers: { "Cache-Control": "public, max-age=300" } });
}
