import { desc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { reports } from "@/lib/db/schema";
import { apiUser, bad, readJson, unauthorized } from "@/lib/mobile-auth";
import { parseRecipientEmails } from "@/lib/recipients";

export const runtime = "nodejs";

type Body = {
  propertyAddress?: string; propertyCity?: string; propertyRegion?: string; propertyPostal?: string;
  clientName?: string; clientEmail?: string; inspectionDate?: string;
};

/** Create a draft report the app will attach clips to. Mirrors the web's create route. */
export async function POST(req: Request) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  const body = await readJson<Body>(req);
  const address = body?.propertyAddress?.trim();
  if (!address) return bad("A property address is required.");
  const recipients = parseRecipientEmails(body?.clientEmail);
  if (!recipients.ok) return bad(recipients.error);

  const [report] = await db
    .insert(reports)
    .values({
      slug: nanoid(12),
      userId: user.id,
      propertyAddress: address,
      propertyCity: body?.propertyCity?.trim() || null,
      propertyRegion: body?.propertyRegion?.trim() || null,
      propertyPostal: body?.propertyPostal?.trim() || null,
      clientName: body?.clientName?.trim() || null,
      clientEmail: recipients.normalized,
      inspectionDate: body?.inspectionDate ? new Date(body.inspectionDate) : new Date(),
      status: "draft",
      source: "app",
    })
    .returning({ id: reports.id, slug: reports.slug });
  return NextResponse.json({ id: report.id, slug: report.slug });
}

/** The inspector's recent reports, for a future "continue on the phone" list. */
export async function GET(req: Request) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  const rows = await db
    .select({ id: reports.id, propertyAddress: reports.propertyAddress, propertyCity: reports.propertyCity, status: reports.status, createdAt: reports.createdAt })
    .from(reports)
    .where(eq(reports.userId, user.id))
    .orderBy(desc(reports.createdAt))
    .limit(50);
  return NextResponse.json({ reports: rows });
}
