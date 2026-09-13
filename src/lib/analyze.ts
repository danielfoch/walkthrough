import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { env } from "./env";
import { SECTION_KEYS } from "./domain";
import { SEVERITIES, COST_BANDS, type TranscriptDoc } from "./db/schema";

const FindingSchema = z.object({
  section: z.enum(SECTION_KEYS as [string, ...string[]]),
  title: z
    .string()
    .describe("Short, specific label. e.g. 'Missing GFCI protection at kitchen counter'"),
  severity: z.enum(SEVERITIES as unknown as [string, ...string[]]),
  what_we_found: z
    .string()
    .describe("Factual description of the observed condition, in the inspector's voice."),
  what_it_means: z
    .string()
    .describe(
      "Plain-English explanation for a non-expert homebuyer: why this matters, what it can lead to. 1-3 sentences, no jargon.",
    ),
  what_to_do: z
    .string()
    .describe("Concrete next step: who to call, rough urgency, what to ask for."),
  location: z.string().nullable().describe("Where in the property, if stated."),
  cost_band: z.enum(COST_BANDS as unknown as [string, ...string[]]).nullable(),
  timestamp_sec: z
    .number()
    .describe("Seconds into the walkthrough where the inspector begins describing this."),
  timestamp_end_sec: z.number().nullable(),
  transcript_quote: z
    .string()
    .describe("The inspector's own words for this item, verbatim from the transcript."),
  glossary: z
    .array(z.object({ term: z.string(), plain_english: z.string() }))
    .describe("Any trade terms used above, decoded. Empty array if none."),
});

const AnalysisSchema = z.object({
  headline: z.string().describe("One line summarising the property's overall condition."),
  overview: z
    .string()
    .describe("2-4 sentences orienting the buyer: what this report covers and the general picture."),
  condition_summary: z
    .string()
    .describe("A frank paragraph on the property's condition relative to its age and type."),
  top_priorities: z
    .array(z.string())
    .describe("3-6 plain-English bullets: what to deal with first, most urgent first."),
  positives: z
    .array(z.string())
    .describe("2-5 things in good condition. Buyers need the balance."),
  scope_notes: z
    .string()
    .nullable()
    .describe("What could not be assessed and why (weather, access, occupancy)."),
  findings: z.array(FindingSchema),
});

export type AnalysisResult = z.infer<typeof AnalysisSchema>;

const SYSTEM = `You are an assistant to a licensed home inspector. You convert the audio narration of a video walkthrough into a structured inspection report that a homebuyer — not another inspector — will read.

GROUND RULES
1. Report ONLY what the inspector actually says. Never invent a defect, a measurement, a code reference, or a cost. If the narration is vague, keep the finding vague.
2. Every finding must be anchored to the moment the inspector describes it. timestamp_sec is when they START describing it — this is used to grab the photograph, so favour the moment the item is most likely on camera over the moment the sentence begins.
3. Split compound narration. If the inspector says "the gutters are loose here and there's rot on this fascia board", that is two findings.
4. Merge repeats. If they circle back to the same item later, keep one finding and use the clearest timestamp.
5. Severity is your judgement of what the inspector described:
   - safety: could injure someone (exposed wiring, missing railings, gas, no smoke alarms, trip hazards)
   - major: significant expense or ongoing damage (roof at end of life, active leaks, foundation movement, failed systems)
   - minor: real defect, modest cost (a cracked pane, a running toilet, damaged trim)
   - maintenance: routine homeowner upkeep (filter changes, caulking, cleaning gutters)
   - note: context with no action (age of a system, a prior repair, a limitation)
   Do not inflate severity. An inspector saying "this is normal wear" is a note.
6. what_it_means is the heart of the report. Write it for someone who has never owned a home. No jargon; if a trade term is unavoidable in the other fields, decode it in glossary. Explain the consequence, not just the condition. Avoid alarmism and avoid false reassurance.
7. what_to_do names the trade to call (roofer, licensed electrician, structural engineer, HVAC technician) and the urgency in ordinary words ("before closing", "within the first year", "next time you re-roof").
8. cost_band only when the inspector gives a real signal about scale, or the item is unambiguous in cost. Otherwise null.
9. If the inspector explicitly disclaims something ("I couldn't get into the crawlspace"), put it in scope_notes, not in findings.
10. Order findings by timestamp_sec, earliest first. Multiple videos have been joined in the inspector's selected order, and all timestamps refer to that continuous walkthrough. The report displays this order; do not group findings by section or severity.

TONE: calm, concrete, useful. This report is read by someone deciding whether to spend a large amount of money. Respect that.`;

function renderTranscript(doc: TranscriptDoc) {
  if (doc.utterances?.length) {
    return doc.utterances
      .map((u) => `[${u.start.toFixed(1)}s–${u.end.toFixed(1)}s] ${u.text}`)
      .join("\n");
  }
  return doc.text;
}

export async function analyzeWalkthrough(args: {
  transcript: TranscriptDoc;
  propertyAddress: string;
  inspectionDate: Date | null;
  durationSec: number | null;
}): Promise<AnalysisResult> {
  const client = new Anthropic({ apiKey: env.anthropicKey });

  const body = [
    `PROPERTY: ${args.propertyAddress}`,
    args.inspectionDate ? `INSPECTED: ${args.inspectionDate.toISOString().slice(0, 10)}` : null,
    args.durationSec ? `WALKTHROUGH LENGTH: ${Math.round(args.durationSec)}s` : null,
    "",
    "TIMESTAMPED NARRATION:",
    renderTranscript(args.transcript),
  ]
    .filter(Boolean)
    .join("\n");

  // Streamed because the output is large: a two-hour walkthrough can yield
  // 80+ findings at ~300 tokens each, and a non-streaming request that long
  // trips the HTTP timeout before the model finishes. finalMessage() still
  // hands back the parsed structured output.
  const stream = client.messages.stream({
    model: "claude-opus-5",
    max_tokens: 64000,
    thinking: { type: "adaptive" },
    system: SYSTEM,
    messages: [{ role: "user", content: body }],
    output_config: { format: zodOutputFormat(AnalysisSchema) },
  });
  const response = await stream.finalMessage();

  if (response.stop_reason === "refusal") {
    throw new Error(
      `Analysis declined by the model (${response.stop_details?.category ?? "unspecified"}). ` +
        `This usually means the audio was not an inspection walkthrough.`,
    );
  }
  if (response.stop_reason === "max_tokens") {
    throw new Error("Analysis was truncated — the walkthrough produced more findings than fit in one response.");
  }

  const parsed = response.parsed_output;
  if (!parsed) throw new Error("Analysis returned no structured output.");
  return parsed as AnalysisResult;
}
