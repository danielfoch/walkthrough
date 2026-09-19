import { readBytesBounded, readJsonBounded, ApiError } from "./http";
import { OAuthError } from "./oauth-contracts";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Cache-Control": "no-store", Pragma: "no-cache" };
export function oauthOptions() { return new Response(null, { status: 204, headers: cors }); }
export async function oauthRoute(fn: () => Promise<unknown>, status = 200) {
  try {
    const value = await fn();
    return value === undefined ? new Response(null, { status, headers: cors }) : Response.json(value, { status, headers: cors });
  } catch (error) {
    const oauth = error instanceof OAuthError ? error : error instanceof ApiError
      ? new OAuthError("invalid_request", "Send a bounded, correctly encoded OAuth request.", error.status)
      : new OAuthError("server_error", "The authorization server could not finish this request.", 500);
    return Response.json({ error: oauth.error, error_description: oauth.message }, { status: oauth.status, headers: { ...cors, ...(oauth.status === 429 ? { "Retry-After": "86400" } : {}) } });
  }
}
export function readRegistration(request: Request) { return readJsonBounded(request, 16_384); }
export async function readOAuthForm(request: Request) {
  if (request.headers.has("authorization")) throw new OAuthError("invalid_client", "Only public clients with token_endpoint_auth_method none are supported.", 401);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/x-www-form-urlencoded") throw new OAuthError("invalid_request", "Send application/x-www-form-urlencoded.", 415);
  let params: URLSearchParams;
  try { params = new URLSearchParams(new TextDecoder("utf-8", { fatal: true }).decode(await readBytesBounded(request, 16_384))); }
  catch (error) { if (error instanceof ApiError) throw error; throw new OAuthError("invalid_request", "Send a valid UTF-8 form."); }
  const body: Record<string, string> = Object.create(null);
  for (const [key, value] of params) {
    if (Object.hasOwn(body, key)) throw new OAuthError("invalid_request", "OAuth parameters must not be repeated.");
    body[key] = value;
  }
  return body;
}

/** Only Vercel's overwritten proxy header is trusted; other hosts share a bounded fallback bucket. */
export function registrationRateBucket(request: Request) {
  return process.env.VERCEL === "1" ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() || "vercel-unknown" : "deployment-shared";
}
