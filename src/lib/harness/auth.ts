import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { harnessKeys, oauthConnections } from "../db/schema";
import { TERMS_VERSION } from "../legal";
import { env } from "../env";
import { ApiError } from "./errors";

export type HarnessPrincipal = {
  userId: string;
  keyId: string;
  termsVersion: string;
  termsAcceptedAt: Date;
};

export const KEY_LIFETIME_DAYS = 90;
export function newHarnessToken() { return `wth_${randomBytes(32).toString("base64url")}`; }
export function hashHarnessToken(token: string) { return createHash("sha256").update(token).digest("hex"); }

/** Separate credentials cannot be used on the legacy paid video-processing API. */
export async function requireHarnessPrincipal(req: Request): Promise<HarnessPrincipal> {
  const match = /^Bearer (wth_[A-Za-z0-9_-]{43})$/i.exec(req.headers.get("authorization") ?? "");
  if (!match) throw new ApiError(401, "unauthorized", "Connect a Walkthrough API key from Dashboard → AI connections.");
  const [key] = await db.select().from(harnessKeys).where(eq(harnessKeys.tokenHash, hashHarnessToken(match[1]))).limit(1);
  if (!key || key.revokedAt || key.expiresAt.getTime() <= Date.now()) {
    throw new ApiError(401, "unauthorized", "This API key is invalid, expired, or revoked.");
  }
  if (key.termsVersion !== TERMS_VERSION) {
    throw new ApiError(403, "terms_changed", "Create a new API key after accepting the current terms in your dashboard.");
  }
  if (key.oauthConnectionId) {
    const [connection] = await db.select().from(oauthConnections).where(eq(oauthConnections.id, key.oauthConnectionId)).limit(1);
    if (!connection || connection.userId !== key.userId || connection.revokedAt ||
      connection.scope !== "walkthrough:inspections" || connection.resource !== `${new URL(env.appUrl).origin}/mcp`) {
      throw new ApiError(401, "unauthorized", "This connection is invalid or revoked. Reconnect from your AI app.");
    }
  }
  // Await the best-effort bookkeeping so serverless teardown cannot leave a promise running.
  if (!key.lastUsedAt || Date.now() - key.lastUsedAt.getTime() > 10 * 60_000) {
    await db.update(harnessKeys).set({ lastUsedAt: new Date() }).where(eq(harnessKeys.id, key.id)).catch(() => {});
  }
  return { userId: key.userId, keyId: key.id, termsVersion: key.termsVersion, termsAcceptedAt: key.termsAcceptedAt };
}
