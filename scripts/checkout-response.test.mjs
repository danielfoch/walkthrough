import assert from "node:assert/strict";
import test from "node:test";
import { checkoutUrl } from "../src/lib/checkout-response.ts";

test("an empty checkout failure gives a useful error instead of a JSON parser error", async () => {
  await assert.rejects(checkoutUrl(new Response(null, { status: 500 })), /Payment could not be started/);
});

test("an HTML checkout failure gives a useful error instead of exposing the response", async () => {
  await assert.rejects(checkoutUrl(new Response("<html>Server error</html>", { status: 502 })), /Payment could not be started/);
});

test("a structured checkout failure preserves the actionable message", async () => {
  await assert.rejects(checkoutUrl(Response.json({ error: "Payments are not set up yet." }, { status: 503 })), /Payments are not set up yet/);
});

test("a successful checkout returns its destination", async () => {
  assert.equal(await checkoutUrl(Response.json({ url: "https://checkout.stripe.com/test" })), "https://checkout.stripe.com/test");
});

test("a malformed success cannot redirect the browser", async () => {
  await assert.rejects(checkoutUrl(Response.json({ url: 42 })), /Payment could not be started/);
});
