import { protectedResourceMetadata } from "@/lib/harness/oauth-contracts";
export const dynamic = "force-dynamic";
export function GET() { return Response.json(protectedResourceMetadata(), { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300" } }); }
