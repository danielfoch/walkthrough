import { z } from "zod";
import { COST_BANDS, SEVERITIES } from "../db/schema";
import { SECTION_KEYS } from "../domain";

export const MAX_ARTIFACT_BYTES = 3 * 1024 * 1024;
export const MAX_TOTAL_ARTIFACT_BYTES = 100 * 1024 * 1024;
export const MAX_ARTIFACTS = 100;
export const MAX_DAILY_INSPECTIONS = 20;
const key = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/);
const hash = z.string().regex(/^[a-fA-F0-9]{64}$/).transform(v => v.toLowerCase());
const text = (max = 12000) => z.string().trim().min(1).max(max);
const seconds = z.number().finite().min(0).max(24 * 60 * 60);
const calendarDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => {
  const date = new Date(`${v}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === v;
}, "Invalid calendar date");

export const artifactSchema = z.object({
  key,
  kind: z.enum(["image", "pdf"]),
  contentType: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
  byteLength: z.number().int().min(1).max(MAX_ARTIFACT_BYTES),
  sha256: hash,
}).strict().refine(a => (a.kind === "pdf") === (a.contentType === "application/pdf"), "Artifact kind and content type must agree");

export const createInspectionSchema = z.object({
  idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{8,120}$/),
  property: z.object({
    address: text(500), city: text(150).optional(), region: text(100).optional(),
    postal: text(30).optional(), clientName: text(200).optional(), inspectionDate: calendarDate.optional(),
  }).strict(),
  harness: z.object({
    name: text(100), model: text(200).optional(), version: text(100).optional(),
    sourceSha256: hash, durationSec: seconds.positive(),
  }).strict(),
  artifacts: z.array(artifactSchema).max(MAX_ARTIFACTS),
}).strict().superRefine((v, ctx) => {
  if (new Set(v.artifacts.map(a => a.key)).size !== v.artifacts.length)
    ctx.addIssue({ code: "custom", path: ["artifacts"], message: "Artifact keys must be unique" });
  if (v.artifacts.reduce((sum, a) => sum + a.byteLength, 0) > MAX_TOTAL_ARTIFACT_BYTES)
    ctx.addIssue({ code: "custom", path: ["artifacts"], message: "Artifact bundle exceeds 100 MiB" });
});

export const processingSchema = z.object({
  transcription: z.literal("harness"), analysis: z.literal("harness"),
  screenshots: z.literal("harness"), rendering: z.literal("harness"),
}).strict();
export const finalizeInspectionSchema = z.object({
  processing: processingSchema,
  transcript: z.object({
    text: z.string().max(500000), durationSec: seconds.positive(),
    utterances: z.array(z.object({ start: seconds, end: seconds, text: text(12000), speaker: text(100).nullable().optional() }).strict()).max(10000),
  }).strict(),
  analysis: z.object({
    headline: text(250), overview: text(), conditionSummary: text(),
    topPriorities: z.array(text(1000)).max(30), positives: z.array(text(1000)).max(50),
    scopeNotes: z.string().max(12000).nullable(),
  }).strict(),
  findings: z.array(z.object({
    key, section: z.enum(SECTION_KEYS), title: text(250), severity: z.enum(SEVERITIES),
    whatWeFound: text(), whatItMeans: text(), whatToDo: text(),
    timestampSec: seconds.optional(), timestampEndSec: seconds.optional(),
    transcriptQuote: text(4000).optional(), location: text(500).optional(),
    costBand: z.enum(COST_BANDS).optional(),
    glossary: z.array(z.object({ term: text(100), plainEnglish: text(1000) }).strict()).max(30).optional(),
    artifactKeys: z.array(key).max(20),
  }).strict()).max(300),
  coverArtifactKey: key.optional(), renderedArtifactKey: key.optional(),
}).strict().superRefine((v, ctx) => {
  if (new Set(v.findings.map(f => f.key)).size !== v.findings.length)
    ctx.addIssue({ code: "custom", path: ["findings"], message: "Finding keys must be unique" });
  let previousStart = 0;
  v.transcript.utterances.forEach((u, i) => {
    if (u.start > u.end || u.end > v.transcript.durationSec || u.start < previousStart)
      ctx.addIssue({ code: "custom", path: ["transcript", "utterances", i], message: "Utterances must be ordered and within source duration" });
    previousStart = u.start;
  });
  v.findings.forEach((f, i) => {
    if ((f.timestampSec ?? 0) > v.transcript.durationSec || (f.timestampEndSec ?? 0) > v.transcript.durationSec ||
      (f.timestampEndSec !== undefined && (f.timestampSec === undefined || f.timestampEndSec < f.timestampSec)))
      ctx.addIssue({ code: "custom", path: ["findings", i], message: "Finding timestamps must be within source duration and in order" });
    if (new Set(f.artifactKeys).size !== f.artifactKeys.length)
      ctx.addIssue({ code: "custom", path: ["findings", i, "artifactKeys"], message: "Artifact references must be unique" });
  });
});
export const publishInspectionSchema = z.object({ approved: z.literal(true) }).strict();
export type CreateInspectionInput = z.infer<typeof createInspectionSchema>;
export type FinalizeInspectionInput = z.infer<typeof finalizeInspectionSchema>;
export type ArtifactManifest = z.infer<typeof artifactSchema>;
