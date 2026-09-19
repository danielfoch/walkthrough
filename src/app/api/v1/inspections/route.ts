import { apiRoute, readJsonBounded } from "@/lib/harness/http";
import { createInspection } from "@/lib/harness/service";
export const runtime = "nodejs";
export async function POST(req: Request) {
  return apiRoute(req, async principal => createInspection(principal, await readJsonBounded(req)), 201);
}
