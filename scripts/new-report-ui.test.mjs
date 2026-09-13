import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { JSDOM } from "jsdom";
import { loadSource } from "./helpers/load-source.mjs";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost", pretendToBeVisual: true });
for (const key of ["window", "self", "document", "navigator", "HTMLElement", "Element", "Node", "MutationObserver", "getComputedStyle", "File", "FileList", "FormData"])
  Object.defineProperty(globalThis, key, { configurable: true, value: key === "getComputedStyle" ? dom.window.getComputedStyle.bind(dom.window) : dom.window[key] });
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { render, screen, waitFor, cleanup, act } = await import("@testing-library/react");
const { default: userEvent } = await import("@testing-library/user-event");
const dnd = await import("@dnd-kit/core");
let dragEvents, requests, uploads, landed, failVideo, loseUploadResponse, checkoutAttempts, failOrder;
const policy = loadSource("src/lib/video-uploads.ts");
const list = loadSource("src/app/dashboard/new/VideoUploadList.tsx", {
  "@dnd-kit/core": { ...dnd, DndContext: props => { dragEvents = props; return React.createElement(dnd.DndContext, props); } },
});
const { NewReportForm } = loadSource("src/app/dashboard/new/NewReportForm.tsx", {
  "@/lib/legal": loadSource("src/lib/legal.ts"),
  "@/components/legal/ConsentFields": loadSource("src/components/legal/ConsentFields.tsx"),
  "next/navigation": { useRouter: () => ({ push() {} }) },
  "@/lib/recipients": loadSource("src/lib/recipients.ts"),
  "@/lib/video-uploads": policy,
  "@/lib/checkout-response": loadSource("src/lib/checkout-response.ts"),
  "./VideoUploadList": list,
  "@vercel/blob/client": { upload: async (path, file, options) => {
    uploads.push(file.name);
    if (file.name === failVideo) throw new Error("Connection lost");
    landed.add(JSON.parse(options.clientPayload).clipId);
    options.onUploadProgress({ percentage: 100 });
    if (loseUploadResponse) { loseUploadResponse = false; throw new Error("Response lost"); }
    return { pathname: path };
  } },
});
const files = () => [new File(["aaa"], "Video A.mp4", { type: "video/mp4" }), new File(["bbbb"], "Video B.mov", { type: "video/quicktime" })];
test.beforeEach(() => {
  requests = []; uploads = []; landed = new Set(); failVideo = null; loseUploadResponse = false; checkoutAttempts = 0; failOrder = false;
  globalThis.fetch = async (url, options) => {
    const body = options?.body ? JSON.parse(options.body) : null;
    requests.push({ url, body });
    if (url === "/api/reports") return Response.json({ id: "report" });
    if (url.endsWith("/videos")) return Response.json({ videos: body.videos.map(v => ({ id: v.id, pathname: `reports/report/clips/${v.id}` })) });
    if (url.endsWith("/complete")) return landed.has(url.split("/").at(-2)) ? Response.json({ ok: true }) : Response.json({ error: "Not uploaded" }, { status: 409 });
    if (url.endsWith("/finish")) return failOrder ? Response.json({ error: "Order could not be saved" }, { status: 503 }) : Response.json({ ok: true });
    if (url.endsWith("/checkout")) { checkoutAttempts++; return Response.json({ error: "Payment unavailable" }, { status: 503 }); }
    throw new Error(`Unexpected request ${url}`);
  };
});
test.afterEach(cleanup);
test.after(() => dom.window.close());
async function setup() {
  const user = userEvent.setup();
  render(React.createElement(NewReportForm));
  await user.click(screen.getByRole("checkbox", { name: /I agree/ }));
  await user.type(screen.getByLabelText("Property address"), "42 Test Street");
  await user.upload(screen.getByLabelText("Choose walkthrough videos"), files());
  return user;
}

test("invalid comma-separated emails block upload before creating a report", async () => {
  const user = await setup();
  await user.type(screen.getByLabelText("Client emails"), "alice@example.com, invalid");
  assert.equal(screen.getByRole("button", { name: "Upload videos" }).disabled, true);
  assert.match(screen.getByRole("alert").textContent, /valid email/);
  assert.equal(requests.length, 0);
  await user.clear(screen.getByLabelText("Client emails"));
  await user.type(screen.getByLabelText("Client emails"), "alice@example.com, bob@example.com");
  assert.equal(screen.getByRole("button", { name: "Upload videos" }).disabled, false);
  await user.click(screen.getByRole("button", { name: "Upload videos" }));
  await screen.findByRole("button", { name: "Continue to payment" });
  assert.equal(requests[0].body.clientEmail, "alice@example.com, bob@example.com");
  assert.equal(checkoutAttempts, 0);
});

test("uploaded videos can be reordered B before A and that order is finalized before checkout", async () => {
  const user = await setup();
  await user.click(screen.getByRole("button", { name: "Upload videos" }));
  await screen.findByRole("button", { name: "Continue to payment" });
  assert.deepEqual(uploads, ["Video A.mp4", "Video B.mov"]);
  const manifest = requests.find(r => r.url.endsWith("/videos")).body.videos;
  await user.click(screen.getByRole("button", { name: "Reorder Videos" }));
  assert.equal(screen.getByRole("button", { name: "Continue to payment" }).disabled, true);
  await act(async () => dragEvents.onDragEnd({ active: { id: manifest[1].id }, over: { id: manifest[0].id } }));
  await waitFor(() => assert.equal(screen.getByRole("button", { name: "Done reordering" }).disabled, false));
  assert.deepEqual(requests.find(r => r.url.endsWith("/finish")).body.order, [manifest[1].id, manifest[0].id]);
  await user.click(screen.getByRole("button", { name: "Done reordering" }));
  await user.click(screen.getByRole("button", { name: "Continue to payment" }));
  await screen.findByText("Payment unavailable");
  assert.deepEqual(requests.find(r => r.url.endsWith("/finish")).body.order, [manifest[1].id, manifest[0].id]);
  assert.equal(requests.at(-1).url, "/api/reports/report/checkout");
  await user.click(screen.getByRole("button", { name: "Continue to payment" }));
  await waitFor(() => assert.equal(checkoutAttempts, 2));
  assert.equal(requests.filter(r => r.url.endsWith("/finish")).length, 2);
  assert.equal(requests.filter(r => r.url === "/api/reports").length, 1);
  assert.equal(uploads.length, 2);
});

test("a failed order save blocks proceeding and can retry without losing the requested order", async () => {
  const user = await setup();
  await user.click(screen.getByRole("button", { name: "Upload videos" }));
  await screen.findByRole("button", { name: "Continue to payment" });
  const manifest = requests.find(r => r.url.endsWith("/videos")).body.videos;
  failOrder = true;
  await user.click(screen.getByRole("button", { name: "Reorder Videos" }));
  await act(async () => dragEvents.onDragEnd({ active: { id: manifest[1].id }, over: { id: manifest[0].id } }));
  await screen.findByText("Order could not be saved");
  assert.equal(screen.getByRole("button", { name: "Continue to payment" }).disabled, true);
  assert.equal(screen.getByRole("button", { name: "Done reordering" }).disabled, true);
  failOrder = false;
  await user.click(screen.getByRole("button", { name: "Retry saving order" }));
  await waitFor(() => assert.equal(screen.getByRole("button", { name: "Done reordering" }).disabled, false));
  const saves = requests.filter(r => r.url.endsWith("/finish"));
  assert.equal(saves.length, 2);
  assert.deepEqual(saves[1].body.order, [manifest[1].id, manifest[0].id]);
  assert.equal(uploads.length, 2);
});

test("partial failures retry only the remaining video and keep the original report", async () => {
  const user = await setup(); failVideo = "Video B.mov";
  await user.click(screen.getByRole("button", { name: "Upload videos" }));
  await screen.findByText("Connection lost");
  assert.equal(screen.getByRole("button", { name: "Reorder Videos" }).disabled, true);
  failVideo = null;
  await user.click(screen.getByRole("button", { name: "Retry uploads" }));
  await screen.findByRole("button", { name: "Continue to payment" });
  assert.equal(screen.getByRole("button", { name: "Reorder Videos" }).disabled, false);
  assert.deepEqual(uploads, ["Video A.mp4", "Video B.mov", "Video B.mov"]);
  assert.equal(requests.filter(r => r.url === "/api/reports").length, 1);
  assert.equal(checkoutAttempts, 0);
});

test("a lost upload response is recovered from storage without uploading the video twice", async () => {
  const user = await setup(); loseUploadResponse = true;
  await user.click(screen.getByRole("button", { name: "Upload videos" }));
  await screen.findByText("Response lost");
  await user.click(screen.getByRole("button", { name: "Retry uploads" }));
  await screen.findByRole("button", { name: "Continue to payment" });
  assert.deepEqual(uploads, ["Video A.mp4", "Video B.mov"]);
  assert.equal(requests.filter(r => r.url === "/api/reports").length, 1);
});


test("terms must be accepted before any report or upload request; training stays optional", async () => {
  const user = await setup();
  const terms = screen.getByRole("checkbox", { name: /I agree/ });
  const improvement = screen.getByRole("checkbox", { name: /Help make home inspections better/ });
  assert.equal(improvement.checked, false);
  assert.equal(improvement.required, false);
  await user.click(terms);
  await user.click(screen.getByRole("button", { name: "Upload videos" }));
  assert.equal(requests.length, 0);
  assert.equal(uploads.length, 0);
  await user.click(terms);
  await user.click(screen.getByRole("button", { name: "Upload videos" }));
  await screen.findByRole("button", { name: "Continue to payment" });
  assert.equal(requests[0].body.termsAccepted, true);
  assert.equal(requests[0].body.termsVersion, "2026-09-13");
  assert.equal(requests[0].body.modelImprovement, false);
});

test("explicit optional opt-in sends a versioned boolean and is preserved across upload retries", async () => {
  const user = await setup();
  await user.click(screen.getByRole("checkbox", { name: /Help make home inspections better/ }));
  failVideo = "Video B.mov";
  await user.click(screen.getByRole("button", { name: "Upload videos" }));
  await screen.findByText("Connection lost");
  assert.equal(requests[0].body.modelImprovement, true);
  assert.equal(requests[0].body.improvementVersion, "2026-09-13");
  assert.ok(screen.getByRole("link", { name: /Manage this report/ }));
  failVideo = null;
  await user.click(screen.getByRole("button", { name: "Retry uploads" }));
  await screen.findByRole("button", { name: "Continue to payment" });
  assert.equal(requests.filter(r => r.url === "/api/reports").length, 1);
});
