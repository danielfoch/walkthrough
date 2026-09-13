import assert from "node:assert/strict";
import test from "node:test";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import ffmpeg from "ffmpeg-static";
import sharp from "sharp";
import { loadSource } from "./helpers/load-source.mjs";

const exec = promisify(execFile);
const frames = loadSource("src/lib/frames.ts", {
  "server-only": {}, "ffmpeg-static": { default: ffmpeg },
  sharp: { default: sharp }, "node:path": { default: path },
});
const dir = await mkdtemp(path.join(tmpdir(), "walkthrough-audio-test-"));
const videoB = path.join(dir, "b.mp4");
const videoA = path.join(dir, "a.mp4");
const silentVideo = path.join(dir, "silent.mp4");
// Different sample rates/channel counts are normal when videos come from different devices.
// B's audio starts late and ends early; those gaps still occupy time in the source video.
await exec(ffmpeg, ["-nostdin", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=red:s=64x64:d=2:r=10",
  "-itsoffset", "0.4", "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000:duration=0.4",
  "-c:v", "libx264", "-c:a", "aac", "-ac", "2", "-y", videoB]);
await exec(ffmpeg, ["-nostdin", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=blue:s=64x64:d=3:r=10",
  "-f", "lavfi", "-i", "sine=frequency=880:sample_rate=44100:duration=3",
  "-c:v", "libx264", "-c:a", "aac", "-ac", "1", "-y", videoA]);
await exec(ffmpeg, ["-nostdin", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=green:s=64x64:d=2:r=10",
  "-c:v", "libx264", "-an", "-y", silentVideo]);

async function decode(buffer, name) {
  const input = path.join(dir, `${name}.m4a`);
  const output = path.join(dir, `${name}.pcm`);
  await writeFile(input, buffer);
  await exec(ffmpeg, ["-nostdin", "-loglevel", "error", "-i", input, "-ac", "1", "-ar", "16000", "-f", "s16le", "-y", output]);
  const pcm = await readFile(output);
  const samples = Array.from({ length: pcm.length / 2 }, (_, i) => pcm.readInt16LE(i * 2));
  return { samples, durationSec: await frames.probeDurationSec(input) };
}

function segment(samples, startSec, endSec) {
  const window = samples.slice(startSec * 16000, endSec * 16000);
  const rms = Math.sqrt(window.reduce((sum, s) => sum + s * s, 0) / window.length);
  let crossings = 0;
  for (let i = 1; i < window.length; i++) if (window[i - 1] < 0 && window[i] >= 0) crossings++;
  return { rms, frequency: crossings / (endSec - startSec) };
}

test("prepared clip audio preserves leading and trailing video time for later frame offsets", async () => {
  assert.equal(await frames.probeDurationSec(videoB), 2);
  const decoded = await decode(await frames.extractAudio(videoB, { durationSec: 2 }), "prepared-b");
  assert.ok(Math.abs(decoded.durationSec - 2) < 0.02, `expected two seconds, got ${decoded.durationSec}`);
  assert.ok(segment(decoded.samples, 0.05, 0.25).rms < 20, "the leading video time must remain silent");
  const narrated = segment(decoded.samples, 0.45, 0.65);
  assert.ok(narrated.rms > 1000);
  assert.ok(Math.abs(narrated.frequency - 440) < 10);
  assert.ok(segment(decoded.samples, 1.2, 1.8).rms < 20, "short audio must be padded to the video's duration");
});

test("mixed recordings concatenate B then A with A starting at the measured B video boundary", async () => {
  const decoded = await decode(await frames.extractAudio([videoB, videoA], { clipDurationsSec: [2, 3] }), "joined");
  assert.ok(Math.abs(decoded.durationSec - 5) < 0.02, `expected five seconds, got ${decoded.durationSec}`);
  assert.ok(segment(decoded.samples, 1.2, 1.8).rms < 20, "A must not begin in B's silent video tail");
  const first = segment(decoded.samples, 0.45, 0.65);
  const second = segment(decoded.samples, 2.2, 2.8);
  assert.ok(Math.abs(first.frequency - 440) < 10, `expected B's 440 Hz tone, got ${first.frequency}`);
  assert.ok(second.rms > 1000);
  assert.ok(Math.abs(second.frequency - 880) < 10, `expected A's 880 Hz tone, got ${second.frequency}`);
});

test("joining cached prepared tracks keeps the same video boundary after the audio upload round trip", async () => {
  const preparedB = path.join(dir, "cached-b.m4a");
  const preparedA = path.join(dir, "cached-a.m4a");
  await writeFile(preparedB, await frames.extractAudio(videoB, { durationSec: 2 }));
  await writeFile(preparedA, await frames.extractAudio(videoA, { durationSec: 3 }));
  const decoded = await decode(await frames.extractAudio([preparedB, preparedA], { clipDurationsSec: [2, 3] }), "cached-joined");
  assert.ok(Math.abs(decoded.durationSec - 5) < 0.02);
  assert.ok(segment(decoded.samples, 1.8, 1.95).rms < 20);
  assert.ok(Math.abs(segment(decoded.samples, 2.05, 2.25).frequency - 880) < 10);
});

test("a video without an audio track keeps its measured duration before the next narrated clip", async () => {
  const durationSec = await frames.probeDurationSec(silentVideo);
  assert.equal(durationSec, 2);
  const prepared = path.join(dir, "cached-silent.m4a");
  const audio = await frames.extractAudio(silentVideo, { durationSec });
  const silent = await decode(audio, "silent-audio");
  assert.ok(Math.abs(silent.durationSec - 2) < 0.02);
  assert.ok(segment(silent.samples, 0.1, 1.9).rms < 20);
  await writeFile(prepared, audio);
  const joined = await decode(await frames.extractAudio([prepared, videoA], { clipDurationsSec: [2, 3] }), "silent-then-narrated");
  assert.ok(Math.abs(joined.durationSec - 5) < 0.02);
  assert.ok(segment(joined.samples, 0.1, 1.9).rms < 20);
  const narrated = segment(joined.samples, 2.1, 2.9);
  assert.ok(narrated.rms > 1000);
  assert.ok(Math.abs(narrated.frequency - 880) < 10);
});

test("an unreadable source still fails instead of being replaced with silence", async () => {
  const corruptVideo = path.join(dir, "corrupt.mp4");
  await writeFile(corruptVideo, "not a video");
  await assert.rejects(frames.extractAudio(corruptVideo, { durationSec: 2 }), /Invalid data found when processing input/);
});

test.after(() => rm(dir, { recursive: true, force: true }));
