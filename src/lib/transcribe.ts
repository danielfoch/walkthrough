import "server-only";
import { AssemblyAI } from "assemblyai";
import { env } from "./env";
import type { TranscriptDoc } from "./db/schema";

/**
 * Everything downstream depends only on this shape, so swapping AssemblyAI for
 * Deepgram or Whisper means writing one new `TranscriptionProvider` and
 * changing the export at the bottom of this file.
 */
export type TranscriptResult =
  | { status: "completed"; doc: TranscriptDoc }
  | { status: "processing" }
  | { status: "error"; message: string };

export interface TranscriptionProvider {
  readonly name: string;
  /** Kicks off async transcription; returns the provider's job id. */
  start(input: { audioUrl: string; webhookUrl: string }): Promise<string>;
  /**
   * Fetches a job's current state. Returns `processing` rather than throwing
   * for work that is simply not finished yet — the sweeper polls this, and a
   * long video that is still transcribing must not be treated as a failure.
   */
  fetch(externalId: string): Promise<TranscriptResult>;
}

const assembly = () => new AssemblyAI({ apiKey: env.assemblyaiKey });

export const assemblyAiProvider: TranscriptionProvider = {
  name: "assemblyai",

  async start({ audioUrl, webhookUrl }) {
    const client = assembly();
    const transcript = await client.transcripts.submit({
      audio: audioUrl,
      // Inspectors narrate continuously and often mumble at a distance from the
      // phone; these settings meaningfully improve trade-jargon recall.
      speech_model: "universal",
      punctuate: true,
      format_text: true,
      disfluencies: false,
      webhook_url: webhookUrl,
      word_boost: [
        "GFCI", "AFCI", "soffit", "fascia", "flashing", "joist", "rafter", "truss",
        "grading", "efflorescence", "TPR valve", "double tapped", "knob and tube",
        "federal pacific", "aluminum wiring", "polybutylene", "weep hole", "lintel",
        "sill plate", "vapor barrier", "ridge vent", "drip edge", "P-trap", "backdraft",
      ],
      boost_param: "high",
    });
    return transcript.id;
  },

  async fetch(externalId): Promise<TranscriptResult> {
    const client = assembly();
    const t = await client.transcripts.get(externalId);

    if (t.status === "error") {
      return { status: "error", message: t.error ?? "Transcription failed." };
    }
    if (t.status !== "completed") {
      return { status: "processing" };
    }

    // AssemblyAI reports milliseconds; the rest of the app works in seconds
    // because that is what ffmpeg's -ss and HTML media elements expect.
    const utterances = (t.utterances ?? []).map((u) => ({
      start: u.start / 1000,
      end: u.end / 1000,
      text: u.text,
      speaker: u.speaker ?? null,
    }));

    // No diarisation on a single-narrator walkthrough: fall back to sentence
    // grouping so we still have timestamped chunks to anchor findings to.
    let chunks: TranscriptDoc["utterances"] = utterances;
    if (chunks.length === 0 && t.words?.length) {
      chunks = groupWordsIntoChunks(
        t.words.map((w) => ({ text: w.text, start: w.start / 1000, end: w.end / 1000 })),
      );
    }

    return {
      status: "completed",
      doc: {
        text: t.text ?? "",
        durationSec: t.audio_duration ?? null,
        utterances: chunks,
        words: t.words?.map((w) => ({
          text: w.text,
          start: w.start / 1000,
          end: w.end / 1000,
        })),
      },
    };
  },
};

/** Packs words into ~18s chunks, breaking early on a long pause. */
function groupWordsIntoChunks(
  words: { text: string; start: number; end: number }[],
  maxSeconds = 18,
  pauseSeconds = 1.2,
) {
  const out: TranscriptDoc["utterances"] = [];
  let cur: typeof words = [];

  const flush = () => {
    if (!cur.length) return;
    out.push({
      start: cur[0].start,
      end: cur[cur.length - 1].end,
      text: cur.map((w) => w.text).join(" "),
      speaker: null,
    });
    cur = [];
  };

  for (const w of words) {
    if (cur.length) {
      const gap = w.start - cur[cur.length - 1].end;
      const span = w.end - cur[0].start;
      if (gap > pauseSeconds || span > maxSeconds) flush();
    }
    cur.push(w);
  }
  flush();
  return out;
}

export const transcriber: TranscriptionProvider = assemblyAiProvider;
