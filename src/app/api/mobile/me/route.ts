import { NextResponse } from "next/server";
import { CHECKLIST_VERSION } from "@/lib/checklist";
import { apiUser, unauthorized } from "@/lib/mobile-auth";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const user = await apiUser(req);
  if (!user) return unauthorized();
  return NextResponse.json({
    user: { id: user.id, name: user.name, email: user.email, companyName: user.companyName },
    checklistVersion: CHECKLIST_VERSION,
  });
}
