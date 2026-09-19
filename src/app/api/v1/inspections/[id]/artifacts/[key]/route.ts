import { apiRoute, readBytesBounded } from "@/lib/harness/http";
import { uploadArtifact } from "@/lib/harness/service";
import { MAX_ARTIFACT_BYTES } from "@/lib/harness/contracts";
export const runtime = "nodejs";
export async function PUT(req: Request, context: { params: Promise<{ id: string; key: string }> }) {
  return apiRoute(req, async principal => {
    const { id, key } = await context.params;
    return uploadArtifact(principal, id, key, await readBytesBounded(req, MAX_ARTIFACT_BYTES), req.headers.get("content-type") ?? "");
  });
}
