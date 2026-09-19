import { registerOAuthClient } from "@/lib/harness/oauth";
import { oauthRoute, oauthOptions, readRegistration, registrationRateBucket } from "@/lib/harness/oauth-http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const OPTIONS = oauthOptions;
export function POST(request: Request) {
  return oauthRoute(async () => registerOAuthClient(await readRegistration(request), registrationRateBucket(request)), 201);
}
