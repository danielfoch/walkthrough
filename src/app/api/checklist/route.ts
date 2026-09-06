import { NextResponse } from "next/server";
import { CHECKLIST, CHECKLIST_STATS, ROUTE } from "@/lib/checklist";
import { SECTIONS } from "@/lib/domain";

export const runtime = "nodejs";
export const dynamic = "force-static";

/**
 * The checklist and the guided route as JSON, for the phone app. Static and
 * cacheable: it changes only with a deploy. The app also ships a copy, so an
 * offline inspection still has its prompts; this endpoint lets it refresh.
 */
export async function GET() {
  return NextResponse.json(
    { version: 1, stats: CHECKLIST_STATS, sections: SECTIONS, items: CHECKLIST, route: ROUTE },
    { headers: { "cache-control": "public, max-age=3600, s-maxage=86400" } },
  );
}
