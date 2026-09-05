"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, reports, reportViews } from "@/lib/db";
import { grantAccess, verifyPassword } from "@/lib/report-access";

export type UnlockState = { error?: string };

export async function unlockReport(
  _prev: UnlockState,
  formData: FormData,
): Promise<UnlockState> {
  const slug = String(formData.get("slug") ?? "");
  const password = String(formData.get("password") ?? "");

  if (!slug || !password) return { error: "Enter the password from your email." };

  const [report] = await db.select().from(reports).where(eq(reports.slug, slug));
  if (!report?.passwordHash || report.status !== "ready") {
    return { error: "That password is not correct." };
  }

  const ok = await verifyPassword(password, report.passwordHash);
  if (!ok) return { error: "That password is not correct." };

  await grantAccess(slug);
  await db.insert(reportViews).values({ reportId: report.id }).catch(() => {});

  // The page is a server component and the gate is a client one, so returning
  // success alone would leave the reader staring at the same form. Redirecting
  // re-runs the route with the access cookie now set.
  redirect(`/r/${slug}`);
}
