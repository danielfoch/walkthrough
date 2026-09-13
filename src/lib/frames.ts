import "server-only";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import ffmpegPathImport from "ffmpeg-static";

const exec = promisify(execFile);
const FFMPEG = (ffmpegPathImport as unknown as string) ?? "ffmpeg";

/**
 * ffmpeg reads the blob URL over HTTP range requests, so a 90-second seek into
 * a 2 GB walkthrough transfers a few hundred KB rather than the whole file.
 * That is the only reason this fits inside a serverless function.
 */
const HTTP_ARGS = [
  "-reconnect", "1",
  "-reconnect_streamed", "1",
  "-reconnect_delay_max", "5",
];

export type CapturedFrame = {
  buffer: Buffer;
  width: number;
  height: number;
  timestampSec: number;
  sharpness: number;
};

/**
 * Laplacian-variance blur score. Higher is sharper; a crisp frame scores in the
 * hundreds while a visibly blurred one collapses below ~15.
 *
 * Two things here are load-bearing and easy to get wrong:
 *  - sharp's `.stats()` reads the *input* image and ignores pipeline
 *    operations, so the convolution has to be materialised to raw pixels and
 *    measured by hand. Chaining `.convolve().stats()` silently measures the
 *    unconvolved image and every frame scores the same.
 *  - the downscale is capped at 1280px. Downsampling reconstructs apparent
 *    sharpness, so an aggressive resize flattens the blurry and sharp
 *    candidates into the same score.
 */
async function sharpnessScore(buf: Buffer): Promise<number> {
  try {
    const { data } = await sharp(buf)
      .greyscale()
      .resize({ width: 1280, withoutEnlargement: true })
      .convolve({ width: 3, height: 3, kernel: [0, 1, 0, 1, -4, 1, 0, 1, 0] })
      .raw()
      .toBuffer({ resolveWithObject: true });

    let sum = 0;
    let sumSq = 0;
    for (let i = 0; i < data.length; i++) {
      const v = data[i];
      sum += v;
      sumSq += v * v;
    }
    const mean = sum / data.length;
    return sumSq / data.length - mean * mean;
  } catch {
    return 0;
  }
}

/**
 * Grabs a burst of candidate frames around `timestampSec` and returns the
 * sharpest. An inspector narrating while walking produces a lot of motion blur,
 * and the frame at the exact word is often the worst one in the neighbourhood.
 */
export async function captureBestFrame(
  videoUrl: string,
  timestampSec: number,
  opts: { windowSec?: number; fps?: number } = {},
): Promise<CapturedFrame | null> {
  const windowSec = opts.windowSec ?? 2.0;
  const fps = opts.fps ?? 4;
  const start = Math.max(0, timestampSec - windowSec * 0.35);

  const dir = await mkdtemp(path.join(tmpdir(), "frame-"));
  try {
    await exec(
      FFMPEG,
      [
        "-nostdin",
        "-loglevel", "error",
        ...(videoUrl.startsWith("http") ? HTTP_ARGS : []),
        // -ss before -i is the fast input seek; ffmpeg jumps to the nearest
        // keyframe instead of decoding from the start of the file.
        "-ss", start.toFixed(3),
        "-i", videoUrl,
        "-t", windowSec.toFixed(3),
        "-vf", `fps=${fps}`,
        "-frames:v", String(Math.max(1, Math.ceil(windowSec * fps))),
        "-q:v", "2",
        "-f", "image2",
        path.join(dir, "cand-%03d.jpg"),
      ],
      { timeout: 60_000, maxBuffer: 1024 * 1024 * 8 },
    );

    const files = (await readdir(dir)).filter((f) => f.endsWith(".jpg")).sort();
    if (!files.length) return null;

    let best: CapturedFrame | null = null;
    for (const [i, file] of files.entries()) {
      const buf = await readFile(path.join(dir, file));
      if (buf.length < 1024) continue;
      const score = await sharpnessScore(buf);
      if (!best || score > best.sharpness) {
        const meta = await sharp(buf).metadata();
        best = {
          buffer: buf,
          width: meta.width ?? 0,
          height: meta.height ?? 0,
          timestampSec: start + i / fps,
          sharpness: score,
        };
      }
    }
    return best;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * Corrects for what phone video actually looks like: dim interiors, crushed
 * shadows in crawlspaces and attics, and the softness of a single decoded
 * frame. Deliberately conservative — a home inspection photo is evidence, and
 * over-processing it is a liability.
 */
export async function enhanceFrame(buffer: Buffer): Promise<{
  full: Buffer;
  thumb: Buffer;
  width: number;
  height: number;
}> {
  const base = sharp(buffer).rotate();
  const meta = await base.metadata();

  const full = await base
    .clone()
    .resize({ width: 1600, withoutEnlargement: true, fit: "inside" })
    // Percentile clipping rather than plain normalise(): a single blown-out
    // window or a flashlight hotspot would otherwise drag the whole frame dark.
    .normalise({ lower: 1, upper: 99 })
    .modulate({ brightness: 1.04, saturation: 1.06 })
    .sharpen({ sigma: 1.0, m1: 0.6, m2: 2.0 })
    .jpeg({ quality: 84, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toBuffer();

  const thumb = await sharp(full)
    .resize({ width: 480, withoutEnlargement: true, fit: "inside" })
    .jpeg({ quality: 76, mozjpeg: true })
    .toBuffer();

  const outMeta = await sharp(full).metadata();
  return {
    full,
    thumb,
    width: outMeta.width ?? meta.width ?? 0,
    height: outMeta.height ?? meta.height ?? 0,
  };
}

/** First line of `ffmpeg -version`, or throws — used by the setup diagnostics. */
export async function ffmpegVersion(): Promise<string> {
  const { stdout } = await exec(FFMPEG, ["-version"], { timeout: 10_000 });
  return stdout.split("\n")[0] ?? "ffmpeg";
}

/** Reads container duration from ffmpeg's stderr banner. */
export async function probeDurationSec(videoUrl: string): Promise<number | null> {
  try {
    await exec(
      FFMPEG,
      ["-nostdin", ...(videoUrl.startsWith("http") ? HTTP_ARGS : []), "-i", videoUrl],
      { timeout: 60_000 },
    );
    return null;
  } catch (err: unknown) {
    const stderr = String((err as { stderr?: string })?.stderr ?? "");
    const m = stderr.match(/Duration:\s*(\d+):(\d\d):(\d\d(?:\.\d+)?)/);
    if (!m) return null;
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  }
}

/**
 * Not wired into the pipeline yet — this is the encoder the `video_clip` media
 * rows are waiting on. Kept here so the shape of that work is already settled:
 * same seek strategy, same storage path, different output codec.
 */
export async function captureClip(
  videoUrl: string,
  startSec: number,
  durationSec = 8,
): Promise<Buffer | null> {
  const dir = await mkdtemp(path.join(tmpdir(), "clip-"));
  const out = path.join(dir, "clip.mp4");
  try {
    await exec(
      FFMPEG,
      [
        "-nostdin",
        "-loglevel", "error",
        ...(videoUrl.startsWith("http") ? HTTP_ARGS : []),
        "-ss", Math.max(0, startSec - 1).toFixed(3),
        "-i", videoUrl,
        "-t", durationSec.toFixed(3),
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-crf", "26",
        "-vf", "scale='min(1280,iw)':-2",
        "-c:a", "aac",
        "-b:a", "96k",
        "-movflags", "+faststart",
        out,
      ],
      { timeout: 120_000, maxBuffer: 1024 * 1024 * 8 },
    );
    return await readFile(out);
  } catch {
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * Audio for transcription. Legacy single videos keep the fast stream-copy
 * path. Ordered clips use one audio format and retain each video's measured
 * duration, including silence, so transcript time maps back to the right clip.
 * PCM intermediates avoid incompatible AAC streams and per-clip encoder gaps.
 */
export async function extractAudio(
  videoUrl: string | string[],
  opts: { durationSec?: number; clipDurationsSec?: number[] } = {},
): Promise<Buffer> {
  const urls = Array.isArray(videoUrl) ? videoUrl : [videoUrl];
  if (!urls.length) throw new Error("no video to extract audio from");
  const durations = Array.isArray(videoUrl) ? opts.clipDurationsSec : opts.durationSec == null ? undefined : [opts.durationSec];
  if (durations && (durations.length !== urls.length || durations.some((d) => !Number.isFinite(d) || d <= 0))) {
    throw new Error("Each audio clip needs a positive measured duration.");
  }
  const dir = await mkdtemp(path.join(tmpdir(), "audio-"));
  try {
    if (!Array.isArray(videoUrl)) {
      const out = path.join(dir, "audio.m4a");
      if (opts.durationSec != null) await normalizeAudio(videoUrl, out, opts.durationSec);
      else await demuxAudio(videoUrl, out);
      return await readFile(out);
    }

    const parts: string[] = [];
    for (let i = 0; i < urls.length; i++) {
      const out = path.join(dir, `part-${i}.wav`);
      await normalizeAudio(urls[i], out, durations?.[i], true);
      parts.push(out);
    }

    const list = path.join(dir, "list.txt");
    await writeFile(list, parts.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join("\n"));
    const out = path.join(dir, "audio.m4a");
    const input = ["-nostdin", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list];
    await exec(FFMPEG, [...input, "-ac", "1", "-ar", "16000", "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", "-y", out], { timeout: 240_000, maxBuffer: 1024 * 1024 * 8 });
    return await readFile(out);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function normalizeAudio(videoUrl: string, out: string, durationSec?: number, pcm = false) {
  const normalize = (input: string[]) => exec(FFMPEG, [
    "-nostdin", "-loglevel", "error",
    ...input, "-vn", "-map", "0:a:0",
    // first_pts preserves an audio track that begins after the video. apad
    // keeps a short track from moving the next video's narration earlier.
    "-af", `aresample=16000:async=1:first_pts=0${durationSec == null ? "" : ",apad"}`,
    "-ac", "1", "-ar", "16000",
    ...(durationSec == null ? [] : ["-t", durationSec.toFixed(3)]),
    ...(pcm ? ["-c:a", "pcm_s16le"] : ["-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart"]),
    "-y", out,
  ], { timeout: 240_000, maxBuffer: 1024 * 1024 * 8 });

  try {
    await normalize([...(videoUrl.startsWith("http") ? HTTP_ARGS : []), "-i", videoUrl]);
  } catch (err: unknown) {
    const stderr = String((err as { stderr?: string })?.stderr ?? "");
    // A silent video still occupies its place in the walkthrough. Only this
    // specific missing-stream error permits silence; unreadable or corrupt
    // inputs must continue to fail instead of losing narration unnoticed.
    if (durationSec == null || !/Stream map ['"]0:a:0['"] matches no streams/i.test(stderr)) throw err;
    await normalize(["-f", "lavfi", "-i", "anullsrc=r=16000:cl=mono"]);
  }
}

async function demuxAudio(videoUrl: string, out: string) {
  const input = [
    "-nostdin",
    "-loglevel", "error",
    ...(videoUrl.startsWith("http") ? HTTP_ARGS : []),
    "-i", videoUrl,
    "-vn",
    "-map", "0:a:0",
  ];
  try {
    await exec(
      FFMPEG,
      [...input, "-c:a", "copy", "-movflags", "+faststart", "-y", out],
      { timeout: 240_000, maxBuffer: 1024 * 1024 * 8 },
    );
  } catch {
    await exec(
      FFMPEG,
      [...input, "-ac", "1", "-ar", "16000", "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", "-y", out],
      { timeout: 240_000, maxBuffer: 1024 * 1024 * 8 },
    );
  }
}
