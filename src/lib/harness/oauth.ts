import "server-only";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db, oauthClients, oauthConnections, oauthCodes, oauthRefreshTokens, harnessKeys } from "../db";
import { TERMS_VERSION } from "../legal";
import { OAuthError, OAUTH_SCOPE, AUTH_CODE_SECONDS, ACCESS_TOKEN_SECONDS, REFRESH_TOKEN_SECONDS, oauthResource, authorizationSchema, registrationSchema, tokenSchema, revocationSchema } from "./oauth-contracts";
export { OAuthError, OAUTH_SCOPE, oauthResource } from "./oauth-contracts";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const secret = (prefix: string) => `${prefix}_${randomBytes(32).toString("base64url")}`;
const invalidGrant = () => new OAuthError("invalid_grant", "The authorization grant is invalid, expired, revoked, or already used.");
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

function assertResource(resource: string) {
  if (resource !== oauthResource()) throw new OAuthError("invalid_target", "Request a token for this Walkthrough MCP resource.");
}

/** Public-client DCR. Redirects are stored and compared, never fetched. */
export async function registerOAuthClient(raw: unknown, rateBucket: string) {
  const parsed = registrationSchema.safeParse(raw);
  if (!parsed.success) throw new OAuthError("invalid_client_metadata", "Use public-client authorization_code/refresh_token, S256 PKCE and exact HTTPS (or loopback HTTP) redirect URIs.");
  const input = parsed.data;
  if (new Set(input.redirect_uris).size !== input.redirect_uris.length) throw new OAuthError("invalid_redirect_uri", "Register distinct redirect URIs.");
  const clientId = `wtclient_${randomBytes(24).toString("base64url")}`;
  const bucket = `ip:${hash(rateBucket.slice(0, 512))}`;
  const created = await db.execute(sql`
    WITH ip_quota AS (
      INSERT INTO oauth_registration_usage (bucket, day, count)
      VALUES (${bucket}, to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD'), 1)
      ON CONFLICT (bucket, day) DO UPDATE SET count = oauth_registration_usage.count + 1
      WHERE oauth_registration_usage.count < 20
      RETURNING bucket
    ), global_quota AS (
      INSERT INTO oauth_registration_usage (bucket, day, count)
      SELECT 'global', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD'), 1 FROM ip_quota
      ON CONFLICT (bucket, day) DO UPDATE SET count = oauth_registration_usage.count + 1
      WHERE oauth_registration_usage.count < 1000
      RETURNING bucket
    )
    INSERT INTO oauth_client (client_id, client_name, redirect_uris)
    SELECT ${clientId}, ${input.client_name}, ${JSON.stringify(input.redirect_uris)}::jsonb
    FROM global_quota
    RETURNING client_id`);
  if (!created.rows.length) throw new OAuthError("temporarily_unavailable", "Client registration is rate limited. Retry tomorrow in UTC.", 429);
  return { client_id: clientId, client_id_issued_at: Math.floor(Date.now() / 1000), client_name: input.client_name, redirect_uris: input.redirect_uris, token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], scope: OAUTH_SCOPE };
}

export async function validateAuthorizationRequest(raw: unknown) {
  const parsed = authorizationSchema.safeParse(raw);
  if (!parsed.success) throw new OAuthError("invalid_request", "Use an authorization-code request with S256 PKCE, the allowed scope and an exact registered redirect URI.");
  const request = parsed.data;
  assertResource(request.resource);
  const [client] = await db.select().from(oauthClients).where(eq(oauthClients.clientId, request.client_id)).limit(1);
  if (!client) throw new OAuthError("invalid_client", "This OAuth client is not registered.");
  if (!client.redirectUris.includes(request.redirect_uri)) throw new OAuthError("invalid_request", "The redirect URI is not registered for this client.");
  return { request, client };
}

/** Called only by the signed-in consent server action; do not expose a direct API for this. */
export async function issueAuthorizationCode(userId: string, raw: unknown, consent: { termsAccepted: boolean; termsVersion: string }) {
  if (!userId || consent.termsAccepted !== true || consent.termsVersion !== TERMS_VERSION) throw new OAuthError("access_denied", "Accept the current terms to connect this client.");
  const { request, client } = await validateAuthorizationRequest(raw);
  const code = secret("wtc");
  const connectionId = randomUUID();
  await db.execute(sql`
    WITH connection AS (
      INSERT INTO oauth_connection (id, user_id, client_id, label, scope, resource, terms_version, terms_accepted_at)
      VALUES (${connectionId}, ${userId}, ${client.clientId}, ${client.clientName}, ${OAUTH_SCOPE}, ${request.resource}, ${TERMS_VERSION}, now()) RETURNING id
    )
    INSERT INTO oauth_code (code_hash, connection_id, redirect_uri, code_challenge, expires_at)
    SELECT ${hash(code)}, id, ${request.redirect_uri}, ${request.code_challenge}, now() + (${AUTH_CODE_SECONDS} * interval '1 second') FROM connection`);
  const redirect = new URL(request.redirect_uri);
  redirect.searchParams.set("code", code);
  if (request.state !== undefined) redirect.searchParams.set("state", request.state);
  return { redirectUrl: redirect.toString() };
}

async function revokeFamily(connectionId: string) {
  await db.execute(sql`
    WITH revoked AS (UPDATE oauth_connection SET revoked_at = coalesce(revoked_at, now()) WHERE id = ${connectionId} RETURNING id)
    UPDATE harness_key SET revoked_at = coalesce(revoked_at, now() AT TIME ZONE 'UTC') WHERE oauth_connection_id IN (SELECT id FROM revoked)`);
}

function assertConnection(connection: typeof oauthConnections.$inferSelect, clientId: string, resource: string) {
  if (connection.clientId !== clientId || connection.resource !== resource || connection.scope !== OAUTH_SCOPE || connection.revokedAt || connection.termsVersion !== TERMS_VERSION) throw invalidGrant();
}

export async function exchangeOAuthToken(raw: unknown) {
  const parsed = tokenSchema.safeParse(raw);
  if (!parsed.success) throw new OAuthError("invalid_request", "Send a valid public-client authorization_code or refresh_token request; a resource is required.");
  const input = parsed.data;
  assertResource(input.resource);
  const access = secret("wth");
  const refresh = secret("wtr");
  const keyId = randomUUID();
  if (input.grant_type === "authorization_code") {
    const [found] = await db.select({ code: oauthCodes, connection: oauthConnections }).from(oauthCodes)
      .innerJoin(oauthConnections, eq(oauthConnections.id, oauthCodes.connectionId)).where(eq(oauthCodes.codeHash, hash(input.code))).limit(1);
    if (!found) throw invalidGrant();
    assertConnection(found.connection, input.client_id, input.resource);
    const challenge = createHash("sha256").update(input.code_verifier).digest("base64url");
    if (found.code.redirectUri !== input.redirect_uri || !same(found.code.codeChallenge, challenge)) throw invalidGrant();
    if (found.code.usedAt) { await revokeFamily(found.connection.id); throw invalidGrant(); }
    if (found.code.expiresAt.getTime() <= Date.now()) throw invalidGrant();
    // Consuming and issuing are one statement: concurrent exchanges cannot issue twice.
    const issued = await db.execute(sql`
      WITH consumed AS (
        UPDATE oauth_code SET used_at = now()
        WHERE code_hash = ${hash(input.code)} AND used_at IS NULL AND expires_at > now()
          AND EXISTS (SELECT 1 FROM oauth_connection c WHERE c.id = oauth_code.connection_id AND c.revoked_at IS NULL AND c.terms_version = ${TERMS_VERSION})
        RETURNING connection_id
      ), access_key AS (
        INSERT INTO harness_key (id, user_id, token_hash, label, terms_version, terms_accepted_at, expires_at, oauth_connection_id)
        SELECT ${keyId}, c.user_id, ${hash(access)}, c.label, c.terms_version, c.terms_accepted_at, (now() AT TIME ZONE 'UTC') + (${ACCESS_TOKEN_SECONDS} * interval '1 second'), c.id
        FROM oauth_connection c JOIN consumed x ON x.connection_id = c.id RETURNING id, oauth_connection_id
      )
      INSERT INTO oauth_refresh_token (token_hash, connection_id, access_key_id, expires_at)
      SELECT ${hash(refresh)}, oauth_connection_id, id, now() + (${REFRESH_TOKEN_SECONDS} * interval '1 second') FROM access_key RETURNING token_hash`);
    if (!issued.rows.length) { await revokeFamily(found.connection.id); throw invalidGrant(); }
  } else {
    const [found] = await db.select({ refresh: oauthRefreshTokens, connection: oauthConnections }).from(oauthRefreshTokens)
      .innerJoin(oauthConnections, eq(oauthConnections.id, oauthRefreshTokens.connectionId)).where(eq(oauthRefreshTokens.tokenHash, hash(input.refresh_token))).limit(1);
    if (!found) throw invalidGrant();
    assertConnection(found.connection, input.client_id, input.resource);
    if (found.refresh.usedAt) { await revokeFamily(found.connection.id); throw invalidGrant(); }
    if (found.refresh.expiresAt.getTime() <= Date.now()) throw invalidGrant();
    const issued = await db.execute(sql`
      WITH consumed AS (
        UPDATE oauth_refresh_token SET used_at = now()
        WHERE token_hash = ${hash(input.refresh_token)} AND used_at IS NULL AND expires_at > now()
          AND EXISTS (SELECT 1 FROM oauth_connection c WHERE c.id = oauth_refresh_token.connection_id AND c.revoked_at IS NULL AND c.terms_version = ${TERMS_VERSION})
        RETURNING connection_id, access_key_id, expires_at
      ), revoked_key AS (
        UPDATE harness_key SET revoked_at = now() AT TIME ZONE 'UTC' WHERE id IN (SELECT access_key_id FROM consumed) RETURNING id
      ), access_key AS (
        INSERT INTO harness_key (id, user_id, token_hash, label, terms_version, terms_accepted_at, expires_at, oauth_connection_id)
        SELECT ${keyId}, c.user_id, ${hash(access)}, c.label, c.terms_version, c.terms_accepted_at,
          LEAST((now() AT TIME ZONE 'UTC') + (${ACCESS_TOKEN_SECONDS} * interval '1 second'), x.expires_at AT TIME ZONE 'UTC'), c.id
        FROM oauth_connection c JOIN consumed x ON x.connection_id = c.id RETURNING id, oauth_connection_id
      )
      INSERT INTO oauth_refresh_token (token_hash, connection_id, access_key_id, expires_at)
      SELECT ${hash(refresh)}, k.oauth_connection_id, k.id, x.expires_at FROM access_key k JOIN consumed x ON x.connection_id = k.oauth_connection_id RETURNING token_hash`);
    if (!issued.rows.length) { await revokeFamily(found.connection.id); throw invalidGrant(); }
    return { access_token: access, token_type: "Bearer", expires_in: Math.min(ACCESS_TOKEN_SECONDS, Math.max(0, Math.floor((found.refresh.expiresAt.getTime() - Date.now()) / 1000))), refresh_token: refresh, scope: OAUTH_SCOPE };
  }
  return { access_token: access, token_type: "Bearer", expires_in: ACCESS_TOKEN_SECONDS, refresh_token: refresh, scope: OAUTH_SCOPE };
}

/** RFC 7009 returns success for unknown tokens and never reveals token ownership. */
export async function revokeOAuthToken(raw: unknown) {
  const parsed = revocationSchema.safeParse(raw);
  if (!parsed.success) throw new OAuthError("invalid_request", "Supply token and client_id for this public client.");
  const input = parsed.data;
  const [client] = await db.select({ id: oauthClients.clientId }).from(oauthClients).where(eq(oauthClients.clientId, input.client_id)).limit(1);
  if (!client) throw new OAuthError("invalid_client", "This OAuth client is not registered.");
  const [refresh] = await db.select({ connectionId: oauthRefreshTokens.connectionId }).from(oauthRefreshTokens)
    .innerJoin(oauthConnections, eq(oauthConnections.id, oauthRefreshTokens.connectionId))
    .where(and(eq(oauthRefreshTokens.tokenHash, hash(input.token)), eq(oauthConnections.clientId, input.client_id))).limit(1);
  if (refresh) { await revokeFamily(refresh.connectionId); return; }
  const [access] = await db.select({ connectionId: harnessKeys.oauthConnectionId }).from(harnessKeys)
    .innerJoin(oauthConnections, eq(oauthConnections.id, harnessKeys.oauthConnectionId))
    .where(and(eq(harnessKeys.tokenHash, hash(input.token)), eq(oauthConnections.clientId, input.client_id))).limit(1);
  if (access?.connectionId) await revokeFamily(access.connectionId);
}
