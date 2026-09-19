import { ZodError } from "zod";
import { requireHarnessPrincipal, type HarnessPrincipal } from "./auth";
import { ApiError } from "./errors";
import { env } from "../env";
export { ApiError } from "./errors";

export async function readBytesBounded(req: Request, maxBytes: number): Promise<Uint8Array> {
  const declared = req.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > maxBytes)) {
    throw new ApiError(413, "payload_too_large", `Request must be at most ${maxBytes} bytes.`);
  }
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) {
        await reader.cancel();
        throw new ApiError(413, "payload_too_large", `Request must be at most ${maxBytes} bytes.`);
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

export async function readJsonBounded(req: Request, maxBytes = 1024 * 1024): Promise<unknown> {
  if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new ApiError(415, "unsupported_media_type", "Send application/json.");
  }
  const bytes = await readBytesBounded(req, maxBytes);
  try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)); }
  catch { throw new ApiError(400, "invalid_json", "Send a valid UTF-8 JSON document."); }
}

export function apiErrorResponse(error: unknown): Response {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (error instanceof ApiError) {
    if (error.status === 401) headers["WWW-Authenticate"] = `Bearer realm="Walkthrough", resource_metadata="${new URL(env.appUrl).origin}/.well-known/oauth-protected-resource/mcp"`;
    if (error.status === 429) headers["Retry-After"] = "3600";
    return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status, headers });
  }
  if (error instanceof ZodError) {
    return Response.json({ error: { code: "invalid_input", message: "Check the inspection payload.", issues: error.issues.map(i => ({ path: i.path.join("."), message: i.message })) } }, { status: 422, headers });
  }
  // Provider errors may contain storage URLs, credentials, SQL, or source content.
  return Response.json({ error: { code: "internal_error", message: "Walkthrough could not finish this request. Retry with the same idempotency key." } }, { status: 500, headers });
}

export async function apiRoute(req: Request, fn: (principal: HarnessPrincipal) => Promise<unknown>, status = 200): Promise<Response> {
  try {
    const principal = await requireHarnessPrincipal(req);
    const result = await fn(principal);
    return result instanceof Response ? result : Response.json(result, { status, headers: { "Cache-Control": "no-store" } });
  } catch (error) { return apiErrorResponse(error); }
}
