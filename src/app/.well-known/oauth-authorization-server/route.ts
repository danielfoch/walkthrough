import { authorizationMetadata } from "@/lib/harness/oauth-contracts";
export const dynamic = "force-dynamic";
export function GET() { return Response.json(authorizationMetadata(), { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300" } }); }
