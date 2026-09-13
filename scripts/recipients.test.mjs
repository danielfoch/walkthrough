import assert from "node:assert/strict";
import test from "node:test";
import { loadSource } from "./helpers/load-source.mjs";

const recipients = loadSource("src/lib/recipients.ts");
const { parseRecipientEmails } = recipients;

test("optional blank recipient fields allow reports to be shared manually", () => {
  for (const value of [undefined, null, "", "  \t\n"]) {
    assert.deepEqual(parseRecipientEmails(value), { ok: true, emails: [], normalized: null });
  }
});

test("comma-separated recipients are trimmed and normalized without changing their spelling", () => {
  assert.deepEqual(parseRecipientEmails("  Alice@example.com , bob+inspection@sub.example.co.uk  "), {
    ok: true,
    emails: ["Alice@example.com", "bob+inspection@sub.example.co.uk"],
    normalized: "Alice@example.com, bob+inspection@sub.example.co.uk",
  });
});

test("duplicate addresses are removed case-insensitively while keeping the first spelling", () => {
  assert.deepEqual(parseRecipientEmails("Alice@example.com, bob@example.com, ALICE@EXAMPLE.COM, bob@example.com"), {
    ok: true,
    emails: ["Alice@example.com", "bob@example.com"],
    normalized: "Alice@example.com, bob@example.com",
  });
});

test("malformed addresses and empty comma entries reject the whole recipient list", () => {
  for (const value of [
    "alice@example.com, broken", "alice@example", "alice@@example.com", "@example.com",
    "alice..smith@example.com", ".alice@example.com", "alice@-example.com", "alice@exam_ple.com",
    "Alice <alice@example.com>", "alice@example.com bob@example.com", "alice@example.com; bob@example.com",
    ",alice@example.com", "alice@example.com,", "alice@example.com,,bob@example.com", ",", " , ",
    "alice@example.com\r\nBcc:other@example.com",
  ]) {
    const result = parseRecipientEmails(value);
    assert.equal(result.ok, false, `must reject ${JSON.stringify(value)}`);
    assert.equal(typeof result.error, "string");
    assert.ok(result.error.length > 0);
  }
});

test("nonstring recipient input is rejected rather than treated as an optional blank field", () => {
  for (const value of [0, false, [], ["alice@example.com"], { email: "alice@example.com" }]) {
    assert.equal(parseRecipientEmails(value).ok, false, `must reject ${JSON.stringify(value)}`);
  }
});

test("recipient limits count unique emails and reject more than 50 recipients", () => {
  const addresses = Array.from({ length: 50 }, (_, index) => `client${index}@example.com`);
  const accepted = parseRecipientEmails([...addresses, "CLIENT0@EXAMPLE.COM"].join(", "));
  assert.equal(accepted.ok, true);
  assert.equal(accepted.emails.length, 50);
  const rejected = parseRecipientEmails([...addresses, "one-more@example.com"].join(", "));
  assert.equal(rejected.ok, false);
  assert.match(rejected.error, /50/);
});

function deliveryFixture() {
  const deliveries = [];
  let providerClients = 0;
  const dependencies = {
    "server-only": {},
    "./env": { env: { resendKey: "test-key", fromEmail: "reports@example.com", appUrl: "https://app.example.com" } },
    "./recipients": recipients,
    resend: {
      Resend: class {
        constructor() { providerClients++; }
        emails = {
          send: async (message) => {
            deliveries.push(message);
            return { data: { id: "test-email" }, error: null, headers: null };
          },
        };
      },
    },
  };
  const { sendReportReadyToClient } = loadSource("src/lib/email.ts", dependencies);
  return {
    send: (to) => sendReportReadyToClient({
      to, clientName: "Test client", address: "42 Test Street", slug: "test-report",
      password: "test-password", inspectorName: "Test inspector",
    }),
    deliveries,
    get providerClients() { return providerClients; },
  };
}

test("report delivery gives the provider individual normalized recipients rather than a comma string", async () => {
  const fixture = deliveryFixture();
  const response = await fixture.send("  Alice@example.com, bob@example.com, ALICE@EXAMPLE.COM ");
  assert.deepEqual(fixture.deliveries.map((message) => message.to), [["Alice@example.com", "bob@example.com"]]);
  assert.equal(response.data.id, "test-email");
});

test("report delivery still supports a single recipient", async () => {
  const fixture = deliveryFixture();
  await fixture.send("alice@example.com");
  assert.deepEqual(fixture.deliveries.map((message) => message.to), [["alice@example.com"]]);
});

test("invalid or empty report recipients fail before any email provider call", async () => {
  for (const value of ["", "  ", "alice@example.com,", "alice@example.com, broken", "alice@example.com;bob@example.com"]) {
    const fixture = deliveryFixture();
    await assert.rejects(fixture.send(value), /email|recipient/i);
    assert.deepEqual(fixture.deliveries, []);
    assert.equal(fixture.providerClients, 0);
  }
});
