import { env } from "@/lib/env";
import { MAX_ARTIFACTS, MAX_ARTIFACT_BYTES, MAX_TOTAL_ARTIFACT_BYTES, MAX_DAILY_INSPECTIONS } from "@/lib/harness/contracts";
import { MCP_MAX_REQUEST_BYTES, MCP_PROTOCOL_VERSIONS } from "@/lib/harness/mcp";

export function GET() {
  const base = new URL(env.appUrl).origin;
  return Response.json({
    apiVersion: "1",
    mode: "harness_processed_artifacts",
    endpoints: { openapi: `${base}/api/v1/openapi`, inspections: `${base}/api/v1/inspections`, mcp: `${base}/mcp` },
    authentication: {
      type: "http_bearer", methods: ["api_key", "oauth2_authorization_code_pkce"], setupUrl: `${base}/dashboard/connections`, oauth: true,
      authorizationServerMetadata: `${base}/.well-known/oauth-authorization-server`, protectedResourceMetadata: `${base}/.well-known/oauth-protected-resource/mcp`,
      compatibility: "Remote MCP clients can register public OAuth clients and connect using S256 PKCE. Local tools can use a dashboard API key. Client media-processing capability and availability still require a preflight.",
    },
    accepts: { sourceVideo: false, sourceAudio: false, structuredResult: true, artifactContentTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"], remoteFileUrls: false, localFilePaths: false },
    processing: { transcription: "harness", analysis: "harness", screenshots: "harness", documentRendering: "harness", server: ["validation", "storage", "report_display"] },
    limits: { artifactBytes: MAX_ARTIFACT_BYTES, totalArtifactBytes: MAX_TOTAL_ARTIFACT_BYTES, artifacts: MAX_ARTIFACTS, inspectionsPerDay: MAX_DAILY_INSPECTIONS, restJsonRequestBytes: 1024 * 1024, mcpRequestBytes: MCP_MAX_REQUEST_BYTES },
    mcp: { transport: "streamable_http", protocolVersions: MCP_PROTOCOL_VERSIONS, jsonResponses: true, sessions: false, serverSentEvents: false, artifactTransfer: "base64", providerFileReferences: false },
    workflow: ["create_inspection", "upload_manifest_artifacts", "finalize_private_result", "review", "publish_approved_result"],
    harnessRequirements: ["Read the provided source file", "Extract genuine timestamped frames when including screenshots", "Transcribe actual audio or explicitly describe missing/inaudible audio", "Create structured findings from observed evidence", "Render any PDF within the harness", "Use an authorized artifact upload transport"],
    capabilityNotice: "These are server capabilities, not a guarantee about your chat client. Probe source-file access, media decoding, transcription, rendering and uploads in the current harness before promising a completed result. Optional omitted artifacts must be explained in scopeNotes.",
  }, { headers: { "Cache-Control": "public, max-age=300" } });
}
