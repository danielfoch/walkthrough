import assert from "node:assert/strict";
import test from "node:test";
import { env } from "../src/lib/env.ts";
import { loadSource } from "./helpers/load-source.mjs";

// Exercise the actual email HTML while keeping delivery entirely local.
const email = loadSource("src/lib/email.ts", {
  "server-only": {},
  "./env": { env },
  "./recipients": loadSource("src/lib/recipients.ts"),
  resend: { Resend: class { emails = { send: async (message) => message }; } },
});
const keys = ["NEXT_PUBLIC_APP_URL", "VERCEL_ENV", "VERCEL_URL", "VERCEL_PROJECT_PRODUCTION_URL", "RESEND_API_KEY"];

const cases = [
  {
    name: "preview emails link to the deployment that published the report",
    vars: { VERCEL_ENV: "preview", VERCEL_URL: "report-preview.vercel.app", VERCEL_PROJECT_PRODUCTION_URL: "reports.example.com" },
    origin: "https://report-preview.vercel.app",
  },
  {
    name: "production emails keep the stable production domain",
    vars: { VERCEL_ENV: "production", VERCEL_URL: "report-build.vercel.app", VERCEL_PROJECT_PRODUCTION_URL: "reports.example.com" },
    origin: "https://reports.example.com",
  },
  {
    name: "an explicit environment URL supports a custom preview domain",
    vars: { NEXT_PUBLIC_APP_URL: "https://staging.example.com", VERCEL_ENV: "preview", VERCEL_URL: "report-preview.vercel.app", VERCEL_PROJECT_PRODUCTION_URL: "reports.example.com" },
    origin: "https://staging.example.com",
  },
  {
    name: "local report links stay on the local app",
    vars: {},
    origin: "http://localhost:3000",
  },
];

for (const scenario of cases) {
  test(scenario.name, async () => {
    const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
    try {
      for (const key of keys) delete process.env[key];
      Object.assign(process.env, scenario.vars, { RESEND_API_KEY: "test-only-no-delivery" });
      const args = { to: "test@example.com", address: "Synthetic test", reportId: "test-report", slug: "test-slug", password: "test-password" };
      const inspector = await email.sendReportReadyToInspector(args);
      const client = await email.sendReportReadyToClient({ ...args, clientName: null, inspectorName: "Test inspector" });
      assert.match(inspector.html, new RegExp(`href="${scenario.origin}/dashboard/reports/test-report"`.replaceAll(".", "\\.")));
      for (const message of [inspector, client]) {
        const reportLinks = [...message.html.matchAll(/href="([^"]+\/r\/test-slug)"/g)].map((match) => match[1]);
        assert.deepEqual(reportLinks, [`${scenario.origin}/r/test-slug`]);
      }
    } finally {
      for (const key of keys) {
        if (saved[key] === undefined) delete process.env[key];
        else process.env[key] = saved[key];
      }
    }
  });
}
