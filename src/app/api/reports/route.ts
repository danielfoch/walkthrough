import { NextResponse } from "next/server";
import { parseConsent } from "@/lib/legal";
import { nanoid } from "nanoid";
import { db, reports } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { parseRecipientEmails } from "@/lib/recipients";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const raw: unknown = await request.json().catch(() => null);
  const consent = parseConsent(raw);
  if (!consent.ok) return NextResponse.json({ error: consent.error }, { status: 400 });
  const body = raw as Record<string, unknown>;
  if (typeof body.propertyAddress !== "string" || !body.propertyAddress.trim()) {
    return NextResponse.json({ error: "A property address is required." }, { status: 400 });
  }
  const recipients = parseRecipientEmails(body.clientEmail);
  if (!recipients.ok) return NextResponse.json({ error: recipients.error }, { status: 400 });

  for (const field of ["propertyCity", "propertyRegion", "propertyPostal", "clientName", "inspectionDate"]) {
    if (body[field] !== undefined && typeof body[field] !== "string") {
      return NextResponse.json({ error: "Invalid report details." }, { status: 400 });
    }
  }
  const inspectionDate = body.inspectionDate ? new Date(body.inspectionDate as string) : new Date();
  if (Number.isNaN(inspectionDate.getTime())) return NextResponse.json({ error: "Invalid inspection date." }, { status: 400 });
  const optionalText = (key: string) => (body[key] as string | undefined)?.trim() || null;

  const [report] = await db
    .insert(reports)
    .values({
      ...consent.value,
      slug: nanoid(12),
      userId: user.id,
      propertyAddress: body.propertyAddress.trim(),
      propertyCity: optionalText("propertyCity"),
      propertyRegion: optionalText("propertyRegion"),
      propertyPostal: optionalText("propertyPostal"),
      clientName: optionalText("clientName"),
      clientEmail: recipients.normalized,
      inspectionDate,
      status: "draft",
    })
    .returning();

  return NextResponse.json({ id: report.id, slug: report.slug });
}
