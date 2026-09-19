import { apiRoute, readJsonBounded } from "@/lib/harness/http";
import { finalizeInspection } from "@/lib/harness/service";
export const runtime = "nodejs";
export async function PUT(req: Request, context: { params: Promise<{ id: string }> }) {
  return apiRoute(req, async principal => finalizeInspection(principal, (await context.params).id, await readJsonBounded(req)));
}
