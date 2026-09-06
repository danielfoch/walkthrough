import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "./db";
import { apiTokens, users, type User } from "./db/schema";

/**
 * Bearer-token auth for the phone app. The app never sees a password or a
 * magic link: the dashboard shows a short pairing code, the app redeems it
 * once for a random token, and only the token's hash is stored.
 */
export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function newToken() {
  return `wt_${randomBytes(32).toString("base64url")}`;
}

/** Pairing codes expire this many minutes after the dashboard shows them. */
export const PAIR_CODE_MINUTES = 10;

const PAIR_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function newPairCode(length = 6) {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) out += PAIR_ALPHABET[bytes[i] % PAIR_ALPHABET.length];
  return out;
}

export async function apiUser(req: Request): Promise<User | null> {
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") ?? "");
  if (!m) return null;
  const tokenHash = hashToken(m[1].trim());
  const [row] = await db
    .select({ token: apiTokens, user: users })
    .from(apiTokens)
    .innerJoin(users, eq(users.id, apiTokens.userId))
    .where(eq(apiTokens.tokenHash, tokenHash))
    .limit(1);
  if (!row || row.token.revokedAt) return null;
  const last = row.token.lastUsedAt?.getTime() ?? 0;
  if (Date.now() - last > 10 * 60_000) {
    void Promise.resolve(db.update(apiTokens).set({ lastUsedAt: new Date() }).where(eq(apiTokens.id, row.token.id))).catch(() => {});
  }
  return row.user;
}

export function unauthorized() {
  return NextResponse.json({ error: "This phone isn't paired with a dashboard. Open Dashboard → Phone app for a code." }, { status: 401 });
}

export function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function readJson<T>(req: Request): Promise<T | null> {
  try { return (await req.json()) as T; } catch { return null; }
}
