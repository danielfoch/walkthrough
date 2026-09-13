import assert from "node:assert/strict";
import test from "node:test";
import { loadSource } from "./helpers/load-source.mjs";

for (const surface of ["web", "mobile"]) {
  test(`${surface} creation rejects malformed recipient lists before inserting and normalizes valid lists`, async () => {
    const inserted = [];
    const route = loadSource(`src/app/api/${surface === "mobile" ? "mobile/" : ""}reports/route.ts`, {
      "@/lib/db": { reports: {}, db: { insert: () => ({ values: value => ({ returning: async () => { inserted.push(value); return [{ id: "report", slug: "report" }]; } }) }) } },
      "@/lib/db/schema": { reports: {} }, "@/lib/auth": { requireUser: async () => ({ id: "owner" }) },
      "@/lib/mobile-auth": { apiUser: async () => ({ id: "owner" }), readJson: req => req.json(), bad: (error, status = 400) => Response.json({ error }, { status }), unauthorized: () => Response.json({}, { status: 401 }) },
      "@/lib/legal": loadSource("src/lib/legal.ts"),
      "@/lib/recipients": loadSource("src/lib/recipients.ts"),
    });
    const send = clientEmail => route.POST(new Request("http://localhost", { method: "POST", body: JSON.stringify({ propertyAddress: "42 Test Street", clientEmail, termsAccepted: true, termsVersion: "2026-09-13" }) }));
    for (const invalid of ["good@example.com, bad", "good@example.com,", ["good@example.com"]]) assert.equal((await send(invalid)).status, 400);
    assert.equal(inserted.length, 0);
    assert.equal((await send(" Alice@example.com, bob@example.com, ALICE@example.com ")).status, 200);
    assert.equal(inserted[0].clientEmail, "Alice@example.com, bob@example.com");
    assert.equal((await send("")).status, 200);
    assert.equal(inserted[1].clientEmail, null);
  });
}
