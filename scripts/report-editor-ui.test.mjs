import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { JSDOM } from "jsdom";
import { loadSource } from "./helpers/load-source.mjs";

const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost", pretendToBeVisual: true });
for (const key of ["window", "document", "navigator", "HTMLElement", "Element", "Node", "MutationObserver", "getComputedStyle", "File", "FileList"])
  Object.defineProperty(globalThis, key, { configurable: true, value: key === "getComputedStyle" ? dom.window.getComputedStyle.bind(dom.window) : dom.window[key] });
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
URL.createObjectURL = () => `blob:${crypto.randomUUID()}`;
URL.revokeObjectURL = () => {};
const { render, screen, waitFor, cleanup, act } = await import("@testing-library/react");
const { default: userEvent } = await import("@testing-library/user-event");
const dnd = await import("@dnd-kit/core");
let dragEvents;

const schema = loadSource("src/lib/db/schema.ts");
const domain = loadSource("src/lib/domain.ts");
const state = loadSource("src/app/dashboard/reports/[id]/ReportEditingState.tsx");
let uploadCalls, attachmentCalls, failAttachment, heldUpload;
let removalCalls, heldRemoval, removalFailure;
const actions = {
  updateFinding: async () => ({ ok: true }), updateAnalysis: async () => ({ ok: true }),
  reorderFindings: async () => ({ ok: true }), publishReport: async () => ({ ok: true }),
  attachFindingPhoto: async (_report, findingId, pathname) => {
    attachmentCalls.push(pathname);
    if (failAttachment && pathname.includes("second")) return { ok: false, error: "Connection lost" };
    return { ok: true, photo: { id: pathname, findingId, orderIndex: attachmentCalls.length, type: "image", url: `https://storage.example/${pathname}` } };
  },
  removeFindingPhoto: async (...args) => {
    removalCalls.push(args);
    if (heldRemoval) await heldRemoval;
    if (removalFailure === "network") throw new Error("Network unavailable");
    if (removalFailure) return { ok: false, error: "Couldn't remove this photo. Try again." };
    return { ok: true };
  },
};
const dependencies = {
  "@/lib/domain": domain, "@/lib/db/schema": schema, "./actions": actions,
  "next/navigation": { useRouter: () => ({ refresh: () => {} }) },
  "./ReportEditingState": state,
};
const photos = loadSource("src/app/dashboard/reports/[id]/FindingPhotos.tsx", {
  ...dependencies, "@vercel/blob/client": { upload: async (_path, file, options) => {
    uploadCalls.push(file.name);
    options.onUploadProgress({ percentage: 100 });
    if (heldUpload) await heldUpload;
    return { pathname: file.name };
  } },
});
const { PublishButton } = loadSource("src/app/dashboard/reports/[id]/PublishButton.tsx", dependencies);
const { ReportEditor } = loadSource("src/app/dashboard/reports/[id]/ReportEditor.tsx", {
  ...dependencies, "./FindingPhotos": photos,
  "@dnd-kit/core": { ...dnd, DndContext: props => { dragEvents = props; return React.createElement(dnd.DndContext, props); } },
  "./SortableFinding": loadSource("src/app/dashboard/reports/[id]/SortableFinding.tsx"),
  "@/components/report/SeverityChip": loadSource("src/components/report/SeverityChip.tsx", dependencies),
});
const findings = ["a", "b", "c"].map((id, orderIndex) => ({ id, reportId: "report", orderIndex, title: `Finding ${id}`, section: "other", severity: "note", whatWeFound: "Found", whatItMeans: "Means", whatToDo: "Do", location: null, costBand: null }));
const wrap = child => React.createElement(state.ReportEditingState, null, child, React.createElement(PublishButton, { reportId: "report", clientEmail: null }));
test.beforeEach(() => {
  uploadCalls = []; attachmentCalls = []; failAttachment = false; heldUpload = null;
  removalCalls = []; heldRemoval = null; removalFailure = null;
  globalThis.confirm = () => true;
});
test.afterEach(cleanup);
test.after(() => dom.window.close());

test("reorder mode disables publishing and editing until Done, without discarding drafts", async () => {
  const user = userEvent.setup();
  render(wrap(React.createElement(ReportEditor, { reportId: "report", analysis: null, findings, media: [] })));
  const title = screen.getAllByLabelText("Title")[0];
  await user.clear(title); await user.type(title, "Updated title");
  await user.click(screen.getByRole("button", { name: "Reorder Findings" }));
  assert.equal(screen.getByRole("button", { name: "Publish to client" }).disabled, true);
  assert.equal(screen.getByRole("button", { name: "Add a finding" }).disabled, true);
  assert.ok(title.closest("[inert]"));
  assert.equal(screen.getAllByRole("button", { name: /^Move finding/ }).length, 3);
  await user.click(screen.getByRole("button", { name: "Done reordering" }));
  assert.equal(screen.getByRole("button", { name: "Publish to client" }).disabled, false);
  assert.equal(screen.getAllByLabelText("Title")[0].value, "Updated title");
});

test("a saved drag follows later authoritative order updates from another window", async () => {
  const user = userEvent.setup();
  const editor = rows => wrap(React.createElement(ReportEditor, { reportId: "report", analysis: null, findings: rows, media: [] }));
  const view = render(editor(findings));
  await user.click(screen.getByRole("button", { name: "Reorder Findings" }));
  // Exercise our drop handler; mouse and keyboard sensors are checked in the browser.
  await act(async () => { dragEvents.onDragEnd({ active: { id: "c" }, over: { id: "a" } }); });
  const ids = () => [...document.querySelectorAll("article")].map(el => el.id);
  assert.deepEqual(ids(), ["edit-c", "edit-a", "edit-b"]);
  await user.click(screen.getByRole("button", { name: "Done reordering" }));
  view.rerender(editor([findings[1], findings[2], findings[0]].map((f, orderIndex) => ({ ...f, orderIndex }))));
  assert.deepEqual(ids(), ["edit-b", "edit-c", "edit-a"]);
});

test("multiple photos show equal preview styles, retain successes, and retry attachment without reuploading", async () => {
  failAttachment = true;
  const user = userEvent.setup();
  render(wrap(React.createElement(photos.FindingPhotos, { reportId: "report", findingId: "a", media: [], disabled: false })));
  const input = screen.getByLabelText("Upload finding photos");
  assert.equal(input.multiple, true);
  await user.upload(input, [new File(["first"], "first.jpg", { type: "image/jpeg" }), new File(["second"], "second.jpg", { type: "image/jpeg" })]);
  await screen.findByRole("button", { name: "Retry" });
  assert.deepEqual(uploadCalls, ["first.jpg", "second.jpg"]);
  assert.equal(screen.getAllByRole("img").length, 2);
  assert.ok(screen.getAllByRole("img").every(img => img.className.includes("aspect-[4/3] w-full")));
  assert.equal(screen.getByRole("button", { name: "Publish to client" }).disabled, true);
  failAttachment = false;
  await user.click(screen.getByRole("button", { name: "Retry" }));
  await waitFor(() => assert.equal(screen.queryByRole("button", { name: "Retry" }) === null, true));
  assert.deepEqual(uploadCalls, ["first.jpg", "second.jpg"]);
  assert.deepEqual(attachmentCalls, ["first.jpg", "second.jpg", "second.jpg"]);
  assert.equal(screen.getAllByRole("img").length, 2);
  assert.equal(screen.getByRole("button", { name: "Publish to client" }).disabled, false);
});

test("pending uploads block publishing and allow the same selection again after completion", async () => {
  let release;
  heldUpload = new Promise(resolve => { release = resolve; });
  const user = userEvent.setup();
  render(wrap(React.createElement(photos.FindingPhotos, { reportId: "report", findingId: "a", media: [], disabled: false })));
  const file = new File(["image"], "first.jpg", { type: "image/jpeg" });
  const input = screen.getByLabelText("Upload finding photos");
  await user.upload(input, file);
  assert.equal(screen.getByRole("button", { name: "Publish to client" }).disabled, true);
  assert.equal(input.disabled, true);
  await act(async () => { release(); });
  heldUpload = null;
  await waitFor(() => assert.equal(input.disabled, false));
  await user.upload(input, file);
  await waitFor(() => assert.equal(uploadCalls.length, 2));
});

test("invalid files are skipped while valid photos in the same batch upload", async () => {
  const user = userEvent.setup({ applyAccept: false });
  render(wrap(React.createElement(photos.FindingPhotos, { reportId: "report", findingId: "a", media: [], disabled: false })));
  await user.upload(screen.getByLabelText("Upload finding photos"), [
    new File(["bad"], "bad.txt", { type: "text/plain" }), new File(["good"], "good.png", { type: "image/png" }),
  ]);
  await screen.findByRole("alert");
  await waitFor(() => assert.equal(screen.getByRole("button", { name: "Add photos" }).disabled, false));
  assert.deepEqual(uploadCalls, ["good.png"]);
});

const savedPhotos = ["captured", "uploaded"].map((id, orderIndex) => ({
  id, reportId: "report", findingId: "a", type: "image", source: orderIndex ? "upload" : "frame",
  orderIndex, url: `https://storage.example/${id}.jpg`,
}));
const photoEditor = (media = savedPhotos, disabled = false) => wrap(React.createElement(photos.FindingPhotos, { reportId: "report", findingId: "a", media, disabled }));
const visiblePhotos = () => screen.queryAllByRole("img").map(img => img.getAttribute("src"));

test("saved photos can be removed individually after saving, without returning on a stale refresh", async () => {
  let release;
  heldRemoval = new Promise(resolve => { release = resolve; });
  const user = userEvent.setup();
  const view = render(photoEditor());
  await user.click(screen.getByRole("button", { name: "Remove photo 1" }));
  assert.deepEqual(visiblePhotos(), savedPhotos.map(photo => photo.url));
  assert.equal(screen.getByRole("button", { name: "Publish to client" }).disabled, true);
  assert.equal(screen.getByRole("button", { name: "Add photos" }).disabled, true);
  assert.equal(screen.getByRole("button", { name: "Remove photo 2" }).disabled, true);
  await act(async () => { release(); });
  await waitFor(() => assert.deepEqual(visiblePhotos(), [savedPhotos[1].url]));
  assert.deepEqual(removalCalls, [["report", "a", "captured"]]);
  assert.equal(screen.getByRole("button", { name: "Publish to client" }).disabled, false);
  view.rerender(photoEditor());
  assert.deepEqual(visiblePhotos(), [savedPhotos[1].url]);
  await user.click(screen.getByRole("button", { name: "Remove photo 1" }));
  await waitFor(() => assert.equal(screen.queryAllByRole("img").length, 0));
  assert.ok(screen.getByText("No photo"));
});

test("newly uploaded photos can be removed before a server refresh", async () => {
  const user = userEvent.setup();
  render(photoEditor([]));
  await user.upload(screen.getByLabelText("Upload finding photos"), new File(["image"], "new.jpg", { type: "image/jpeg" }));
  await user.click(await screen.findByRole("button", { name: "Remove photo 1" }));
  await waitFor(() => assert.equal(screen.queryAllByRole("img").length, 0));
  assert.deepEqual(removalCalls, [["report", "a", "new.jpg"]]);
  assert.ok(screen.getByText("No photo"));
});

test("removing a saved photo also discards its pending upload retry after a lost response", async () => {
  failAttachment = true;
  const user = userEvent.setup();
  const view = render(photoEditor([]));
  await user.upload(screen.getByLabelText("Upload finding photos"), new File(["image"], "second.jpg", { type: "image/jpeg" }));
  await screen.findByRole("button", { name: "Retry" });
  // The attachment committed, but its response was lost; a later refresh sees it.
  view.rerender(photoEditor([{ ...savedPhotos[1], id: "second.jpg", pathname: "second.jpg" }]));
  await user.click(screen.getByRole("button", { name: "Remove photo 1" }));
  await waitFor(() => assert.equal(screen.queryByRole("button", { name: "Retry" }) === null, true));
  assert.equal(screen.queryAllByRole("img").length, 0);
  assert.ok(screen.getByText("No photo"));
  assert.equal(screen.getByRole("button", { name: "Publish to client" }).disabled, false);
});

test("cancelled removal keeps the photo and does not save", async () => {
  globalThis.confirm = () => false;
  const user = userEvent.setup();
  render(photoEditor());
  await user.click(screen.getByRole("button", { name: "Remove photo 1" }));
  assert.deepEqual(visiblePhotos(), savedPhotos.map(photo => photo.url));
  assert.deepEqual(removalCalls, []);
  assert.equal(screen.getByRole("button", { name: "Publish to client" }).disabled, false);
});

test("failed removals preserve the photo, show an error and allow retry", async () => {
  const user = userEvent.setup();
  render(photoEditor());
  for (const failure of ["server", "network"]) {
    removalFailure = failure;
    await user.click(screen.getByRole("button", { name: "Remove photo 1" }));
    const alert = await screen.findByRole("alert");
    assert.match(alert.textContent, /try again|retry/i);
    assert.deepEqual(visiblePhotos(), savedPhotos.map(photo => photo.url));
    assert.equal(screen.getByRole("button", { name: "Remove photo 1" }).disabled, false);
    assert.equal(screen.getByRole("button", { name: "Publish to client" }).disabled, false);
  }
  removalFailure = null;
  await user.click(screen.getByRole("button", { name: "Remove photo 1" }));
  await waitFor(() => assert.deepEqual(visiblePhotos(), [savedPhotos[1].url]));
  assert.equal(screen.queryByRole("alert"), null);
});

test("photo removal is disabled while reordering or uploading", async () => {
  const user = userEvent.setup();
  const view = render(photoEditor(savedPhotos, true));
  assert.ok(screen.getAllByRole("button", { name: /^Remove photo/ }).every(button => button.disabled));
  await user.click(screen.getByRole("button", { name: "Remove photo 1" }));
  assert.deepEqual(removalCalls, []);
  view.rerender(photoEditor());
  let release;
  heldUpload = new Promise(resolve => { release = resolve; });
  await user.upload(screen.getByLabelText("Upload finding photos"), new File(["image"], "new.jpg", { type: "image/jpeg" }));
  assert.ok(screen.getAllByRole("button", { name: /^Remove photo/ }).every(button => button.disabled));
  await user.click(screen.getByRole("button", { name: "Remove photo 1" }));
  assert.deepEqual(removalCalls, []);
  await act(async () => { release(); });
  await waitFor(() => assert.equal(screen.getByRole("button", { name: "Add photos" }).disabled, false));
});

test("severity filters keep the Contents anchor for a section whose first finding is hidden", async () => {
  globalThis.IntersectionObserver = class { observe() {} disconnect() {} };
  const severity = loadSource("src/components/report/SeverityChip.tsx", dependencies);
  const viewDeps = { ...dependencies, "@/lib/finding-order": loadSource("src/lib/finding-order.ts"), "./SeverityChip": severity };
  const { ReportBody } = loadSource("src/components/report/ReportBody.tsx", {
    ...viewDeps, "./FindingCard": loadSource("src/components/report/FindingCard.tsx", viewDeps),
    "./Lightbox": loadSource("src/components/report/Lightbox.tsx"),
  });
  const { SectionNav } = loadSource("src/components/report/SectionNav.tsx", viewDeps);
  const rows = [{ ...findings[0], section: "roof" }, { ...findings[1], section: "roof", severity: "safety" }, { ...findings[2], section: "electrical" }];
  const user = userEvent.setup();
  render(React.createElement(React.Fragment, null,
    React.createElement(SectionNav, { findings: rows }), React.createElement(ReportBody, { findings: rows, media: [] })));
  const anchor = screen.getByRole("link", { name: /Roof/ }).getAttribute("href").slice(1);
  await user.click(screen.getByRole("button", { name: /Safety/ }));
  assert.ok(document.getElementById(anchor), "the visible roof finding must retain its Contents anchor");
  assert.equal(document.querySelector("#finding-a"), null);
  assert.ok(document.querySelector("#finding-b"));
});
