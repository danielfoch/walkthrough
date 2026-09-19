"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { harnessKeys, oauthConnections } from "@/lib/db/schema";
import { TERMS_VERSION } from "@/lib/legal";
import { KEY_LIFETIME_DAYS, hashHarnessToken, newHarnessToken } from "@/lib/harness/auth";

export type KeyResult = { token?: string; error?: string };

export async function createConnectionKey(_state: KeyResult, form: FormData): Promise<KeyResult> {
  const user = await requireUser();
  if (!user) return { error: "Sign in again to connect your AI." };
  const label = String(form.get("label") ?? "").trim();
  if (!label || label.length > 80) return { error: "Give this connection a name of 1–80 characters." };
  if (form.get("termsAccepted") !== "on" || form.get("termsVersion") !== TERMS_VERSION) {
    return { error: "Read and accept the current terms before creating a connection." };
  }
  const token = newHarnessToken();
  const now = new Date();
  await db.insert(harnessKeys).values({
    userId: user.id, tokenHash: hashHarnessToken(token), label,
    termsVersion: TERMS_VERSION, termsAcceptedAt: now,
    expiresAt: new Date(now.getTime() + KEY_LIFETIME_DAYS * 86400_000),
  });
  revalidatePath("/dashboard/connections");
  return { token };
}

export async function revokeConnectionKey(form: FormData) {
  const user = await requireUser();
  if (!user) return;
  await db.update(harnessKeys).set({ revokedAt: new Date() }).where(and(
    eq(harnessKeys.id, String(form.get("id") ?? "")), eq(harnessKeys.userId, user.id),
  ));
  revalidatePath("/dashboard/connections");
}

export async function revokeOAuthConnection(form: FormData) {
  const user = await requireUser();
  if (!user) return;
  const id = String(form.get("id") ?? "");
  const changed = await db.update(oauthConnections).set({ revokedAt: new Date() })
    .where(and(eq(oauthConnections.id, id), eq(oauthConnections.userId, user.id))).returning({ id: oauthConnections.id });
  if (changed.length) await db.update(harnessKeys).set({ revokedAt: new Date() }).where(eq(harnessKeys.oauthConnectionId, id));
  revalidatePath("/dashboard/connections");
}
