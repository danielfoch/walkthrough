import { and, eq, gt, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiTokens, deviceCodes, users } from "@/lib/db/schema";
import { bad, hashToken, newToken, readJson } from "@/lib/mobile-auth";

export const runtime = "nodejs";

/** Redeem a dashboard pairing code for a bearer token. One redemption per code. */
export async function POST(req: Request) {
  const body = await readJson<{ code?: string; deviceName?: string }>(req);
  const code = String(body?.code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length < 6) return bad("Enter the six-character code from your dashboard.");

  const [dc] = await db
    .select()
    .from(deviceCodes)
    .where(and(eq(deviceCodes.code, code), isNull(deviceCodes.redeemedAt), gt(deviceCodes.expiresAt, new Date())))
    .limit(1);
  if (!dc) return bad("That code is wrong or has expired. Generate a fresh one on the dashboard.", 400);

  const [user] = await db.select().from(users).where(eq(users.id, dc.userId)).limit(1);
  if (!user) return bad("That account no longer exists.", 400);

  const token = newToken();
  await db.insert(apiTokens).values({
    userId: user.id,
    tokenHash: hashToken(token),
    label: String(body?.deviceName ?? "Phone").slice(0, 80),
  });
  await db.update(deviceCodes).set({ redeemedAt: new Date() }).where(eq(deviceCodes.code, code));

  return NextResponse.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, companyName: user.companyName },
  });
}
