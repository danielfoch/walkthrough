import { apiRoute, readJsonBounded } from "@/lib/harness/http";
import { publishInspection } from "@/lib/harness/service";
export const runtime = "nodejs";
export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  return apiRoute(req, async principal => publishInspection(principal, (await context.params).id, await readJsonBounded(req, 1024)));
}
