import { exchangeOAuthToken } from "@/lib/harness/oauth";
import { oauthRoute, oauthOptions, readOAuthForm } from "@/lib/harness/oauth-http";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const OPTIONS = oauthOptions;
export function POST(request: Request) { return oauthRoute(async () => exchangeOAuthToken(await readOAuthForm(request))); }
