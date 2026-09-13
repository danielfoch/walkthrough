import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { db, reports } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { parseRecipientEmails } from "@/lib/recipients";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = (await request.json()) as Record<string, string | undefined>;
  if (!body.propertyAddress?.trim()) {
    return NextResponse.json({ error: "A property address is required." }, { status: 400 });
  }
  const recipients = parseRecipientEmails(body.clientEmail);
  if (!recipients.ok) return NextResponse.json({ error: recipients.error }, { status: 400 });

  const [report] = await db
    .insert(reports)
    .values({
      slug: nanoid(12),
      userId: user.id,
      propertyAddress: body.propertyAddress.trim(),
      propertyCity: body.propertyCity?.trim() || null,
      propertyRegion: body.propertyRegion?.trim() || null,
      propertyPostal: body.propertyPostal?.trim() || null,
      clientName: body.clientName?.trim() || null,
      clientEmail: recipients.normalized,
      inspectionDate: body.inspectionDate ? new Date(body.inspectionDate) : new Date(),
      status: "draft",
    })
    .returning();

  return NextResponse.json({ id: report.id, slug: report.slug });
}
