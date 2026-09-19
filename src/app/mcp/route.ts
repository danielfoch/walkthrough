import { env } from "@/lib/env";
import { requireHarnessPrincipal } from "@/lib/harness/auth";
import { readJsonBounded } from "@/lib/harness/http";
import { createMcpHandler } from "@/lib/harness/mcp";
import * as services from "@/lib/harness/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handler = createMcpHandler({
  authenticate: requireHarnessPrincipal,
  readJson: readJsonBounded,
  allowedOrigins: () => [new URL(env.appUrl).origin],
  services,
});

export const POST = handler;
export const GET = handler;
export const DELETE = handler;
