"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { apiTokens, deviceCodes } from "@/lib/db/schema";
import { newPairCode } from "@/lib/mobile-auth";

export const PAIR_CODE_MINUTES = 10;

export async function createPairCode() {
  const user = await requireUser();
  await db.insert(deviceCodes).values({
    code: newPairCode(),
    userId: user.id,
    expiresAt: new Date(Date.now() + PAIR_CODE_MINUTES * 60_000),
  });
  revalidatePath("/dashboard/app");
}

export async function revokeToken(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await db.update(apiTokens).set({ revokedAt: new Date() }).where(and(eq(apiTokens.id, id), eq(apiTokens.userId, user.id)));
  revalidatePath("/dashboard/app");
}
