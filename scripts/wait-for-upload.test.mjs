import assert from "node:assert/strict";
import test from "node:test";
import { waitForUpload } from "../src/lib/wait-for-upload.ts";

test("waits for the upload callback before returning a report for checkout", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let report = { id: "report-1", status: "draft", videoUrl: null };
  let finished = false;
  const pending = waitForUpload(async () => report).then((value) => {
    finished = true;
    return value;
  });
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(finished, false, "checkout must wait while the database has no video");

  report = { ...report, status: "uploaded", videoUrl: "https://storage.example/video.mp4" };
  t.mock.timers.tick(1000);
  assert.equal((await pending).videoUrl, "https://storage.example/video.mp4");
});

test("an already confirmed upload proceeds immediately", async () => {
  const report = { status: "uploaded", videoUrl: "https://storage.example/video.mp4" };
  assert.equal(await waitForUpload(async () => report), report);
});

test("a missing report does not start waiting", async () => {
  assert.equal(await waitForUpload(async () => undefined), undefined);
});

test("a delayed callback has a bounded wait so the user can retry", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const report = { status: "draft", videoUrl: null };
  let finished = false;
  const pending = waitForUpload(async () => report).then((value) => {
    finished = true;
    return value;
  });
  for (let second = 0; second < 20 && !finished; second++) {
    await Promise.resolve();
    t.mock.timers.tick(1000);
    await Promise.resolve();
  }
  assert.equal(finished, true, "a missing callback must not hold checkout open indefinitely");
  assert.equal((await pending).videoUrl, null);
});

test("database failures surface instead of being treated as a pending upload", async () => {
  await assert.rejects(waitForUpload(async () => {
    throw new Error("Database unavailable");
  }), /Database unavailable/);
});
