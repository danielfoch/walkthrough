import { apiRoute } from "@/lib/harness/http";
import { getInspection } from "@/lib/harness/service";
export const runtime = "nodejs";
export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  return apiRoute(req, async principal => getInspection(principal, (await context.params).id));
}
