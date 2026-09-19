import { z } from "zod";
import { env } from "../env";

export const OAUTH_SCOPE = "walkthrough:inspections";
export const ACCESS_TOKEN_SECONDS = 3600;
export const REFRESH_TOKEN_SECONDS = 90 * 86400;
export const AUTH_CODE_SECONDS = 300;
export class OAuthError extends Error {
  constructor(public error: string, message: string, public status = 400) { super(message); this.name = "OAuthError"; }
  get error_description() { return this.message; }
}
export function oauthIssuer() { return new URL(env.appUrl).origin; }
export function oauthResource() { return `${oauthIssuer()}/mcp`; }

export function validRedirectUri(value: string): boolean {
  try {
    // Reject parser normalization, credentials, fragments, whitespace and wildcards.
    if (/[\s*\\]/.test(value) || value.includes("#")) return false;
    const url = new URL(value);
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return !url.username && !url.password && (url.protocol === "https:" || (url.protocol === "http:" && loopback));
  } catch { return false; }
}
const redirect = z.string().min(1).max(2048).refine(validRedirectUri);
const token = z.string().min(1).max(512);
export const registrationSchema = z.object({
  client_name: z.string().trim().min(1).max(80).default("AI connector"),
  redirect_uris: z.array(redirect).min(1).max(10),
  token_endpoint_auth_method: z.literal("none").default("none"),
  grant_types: z.array(z.enum(["authorization_code", "refresh_token"])).min(1).max(2).default(["authorization_code", "refresh_token"]),
  response_types: z.array(z.literal("code")).length(1).default(["code"]),
  scope: z.literal(OAUTH_SCOPE).optional(),
}).strip().refine(value => value.grant_types.includes("authorization_code"));
export const authorizationSchema = z.object({
  response_type: z.literal("code"), client_id: token, redirect_uri: redirect,
  scope: z.literal(OAUTH_SCOPE).default(OAUTH_SCOPE), state: z.string().max(2048).optional(),
  code_challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/), code_challenge_method: z.literal("S256"),
  resource: z.string().max(2048),
}).strip();
export const tokenSchema = z.discriminatedUnion("grant_type", [
  z.object({ grant_type: z.literal("authorization_code"), client_id: token, code: token, redirect_uri: redirect,
    code_verifier: z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/), resource: z.string().max(2048), scope: z.literal(OAUTH_SCOPE).optional(),
  }).strict(),
  z.object({ grant_type: z.literal("refresh_token"), client_id: token, refresh_token: token,
    resource: z.string().max(2048), scope: z.literal(OAUTH_SCOPE).optional(),
  }).strict(),
]);
export const revocationSchema = z.object({ client_id: token, token, token_type_hint: z.enum(["access_token", "refresh_token"]).optional() }).strict();

export function authorizationMetadata() {
  const issuer = oauthIssuer();
  return { issuer, authorization_endpoint: `${issuer}/oauth/authorize`, token_endpoint: `${issuer}/api/oauth/token`, registration_endpoint: `${issuer}/api/oauth/register`, revocation_endpoint: `${issuer}/api/oauth/revoke`,
    response_types_supported: ["code"], grant_types_supported: ["authorization_code", "refresh_token"], token_endpoint_auth_methods_supported: ["none"], revocation_endpoint_auth_methods_supported: ["none"],
    code_challenge_methods_supported: ["S256"], scopes_supported: [OAUTH_SCOPE], client_id_metadata_document_supported: false,
  };
}
export function protectedResourceMetadata() {
  return { resource: oauthResource(), authorization_servers: [oauthIssuer()], bearer_methods_supported: ["header"], scopes_supported: [OAUTH_SCOPE], resource_name: "Walkthrough inspection reports" };
}
