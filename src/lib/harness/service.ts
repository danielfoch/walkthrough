import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db, harnessArtifacts, harnessInspections, reports } from "../db";
import { env } from "../env";
import { hashPassword } from "../report-access";
import type { HarnessPrincipal } from "./auth";
import { ApiError } from "./http";
import { createInspectionSchema, finalizeInspectionSchema, publishInspectionSchema, MAX_DAILY_INSPECTIONS } from "./contracts";
import { privateBlobToken, sha256, storeArtifact, verifyArtifact } from "./artifacts";

// Stable across object-key order; array order remains meaningful.
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
  return JSON.stringify(value);
}
const invalid = (message: string) => new ApiError(422, "invalid_request", message);
function parse<T>(schema: { safeParse: (raw: unknown) => { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } } }, raw: unknown): T {
  const result = schema.safeParse(raw);
  if (!result.success) throw invalid(result.error.issues.slice(0, 5).map(i => `${i.path.join(".") || "request"}: ${i.message}`).join("; "));
  return result.data;
}
function isUniqueViolation(error: unknown): boolean {
  for (let current = error, depth = 0; current && typeof current === "object" && depth < 5; depth++) {
    if ("code" in current && current.code === "23505") return true;
    current = "cause" in current ? current.cause : null;
  }
  return false;
}
async function owned(principal: HarnessPrincipal, id: string) {
  const [row] = await db.select({ inspection: harnessInspections, report: reports }).from(harnessInspections)
    .innerJoin(reports, eq(reports.id, harnessInspections.reportId))
    .where(and(eq(harnessInspections.id, id), eq(harnessInspections.userId, principal.userId), eq(reports.source, "harness"))).limit(1);
  if (!row) throw new ApiError(404, "inspection_not_found", "Inspection not found.");
  return row;
}
export async function getInspection(principal: HarnessPrincipal, id: string) {
  const { inspection, report } = await owned(principal, id);
  const assets = await db.select().from(harnessArtifacts).where(eq(harnessArtifacts.inspectionId, id));
  const base = env.appUrl.replace(/\/$/, "");
  return {
    id: inspection.id, reportId: report.id, status: report.status, source: "harness" as const,
    reviewUrl: `${base}/dashboard/reports/${report.id}`,
    shareUrl: report.status === "ready" ? `${base}/r/${report.slug}` : null,
    password: report.status === "ready" ? report.passwordHint : null,
    renderedArtifactUrl: inspection.renderedArtifactId ? `${base}/r/${report.slug}/assets/${inspection.renderedArtifactId}` : null,
    harness: inspection.harness, processing: inspection.processing,
    artifacts: assets.map(a => ({
      key: a.key, kind: a.kind, contentType: a.contentType, byteLength: a.byteLength, sha256: a.sha256,
      uploaded: Boolean(a.uploadedAt), uploadUrl: `${base}/api/v1/inspections/${id}/artifacts/${a.key}`,
      mediaUrl: a.uploadedAt ? `${base}/r/${report.slug}/assets/${a.id}` : null,
    })),
  };
}

export async function createInspection(principal: HarnessPrincipal, raw: unknown) {
  const input = parse(createInspectionSchema, raw);
  const requestHash = sha256(canonicalJson(input));
  const previous = async () => (await db.select().from(harnessInspections).where(and(eq(harnessInspections.userId, principal.userId), eq(harnessInspections.idempotencyKey, input.idempotencyKey))).limit(1))[0];
  const reuse = async (existing: NonNullable<Awaited<ReturnType<typeof previous>>>) => {
    if (existing.requestHash !== requestHash) throw new ApiError(409, "idempotency_conflict", "This idempotency key already belongs to a different request.");
    return getInspection(principal, existing.id);
  };
  const existing = await previous();
  if (existing) return reuse(existing);
  if (input.artifacts.length) privateBlobToken();
  const id = randomUUID();
  const reportId = randomUUID();
  const assets = input.artifacts.map(a => ({ ...a, id: randomUUID(), pathname: `harness/${id}/${a.key}/${a.sha256}` }));
  const property = input.property;
  try {
    // One PostgreSQL statement = one atomic transaction with Neon HTTP. The
    // quota row serializes concurrent creates, and uniqueness rolls back a
    // racing duplicate intake (including its report, quota and artifacts).
    await db.execute(sql`
      WITH quota AS (
        INSERT INTO harness_usage (user_id, day, count) VALUES (${principal.userId}, to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD'), 1)
        ON CONFLICT (user_id, day) DO UPDATE SET count = harness_usage.count + 1
        WHERE harness_usage.count < ${MAX_DAILY_INSPECTIONS} RETURNING count
      ), new_report AS (
        INSERT INTO report (id, slug, user_id, terms_version, terms_accepted_at, property_address, property_city, property_region, property_postal, client_name, inspection_date, source, status, transcript_provider, video_duration_sec)
        SELECT ${reportId}, ${randomBytes(18).toString("base64url")}, ${principal.userId}, ${principal.termsVersion}, ${principal.termsAcceptedAt.toISOString()}::timestamptz,
          ${property.address}, ${property.city ?? null}, ${property.region ?? null}, ${property.postal ?? null}, ${property.clientName ?? null}, ${property.inspectionDate ?? null}::date,
          'harness', 'draft', 'harness', ${input.harness.durationSec}
        FROM quota RETURNING id
      ), new_inspection AS (
        INSERT INTO harness_inspection (id, user_id, key_id, report_id, idempotency_key, request_hash, harness)
        SELECT ${id}, ${principal.userId}, ${principal.keyId}, new_report.id, ${input.idempotencyKey}, ${requestHash}, ${JSON.stringify(input.harness)}::jsonb
        FROM new_report RETURNING id, report_id
      ), new_artifacts AS (
        INSERT INTO harness_artifact (id, inspection_id, report_id, key, kind, content_type, byte_length, sha256, pathname)
        SELECT a.id, i.id, i.report_id, a.key, a.kind, a."contentType", a."byteLength", a.sha256, a.pathname
        FROM new_inspection i, jsonb_to_recordset(${JSON.stringify(assets)}::jsonb)
          AS a(id text, key text, kind text, "contentType" text, "byteLength" integer, sha256 text, pathname text)
        RETURNING id
      ) SELECT id FROM new_inspection`);
  } catch (error) {
    if (isUniqueViolation(error)) {
      const raced = await previous();
      if (raced) return reuse(raced);
    }
    throw error;
  }
  const created = await previous();
  if (!created) throw new ApiError(429, "daily_intake_limit", "The daily limit of 20 inspection intakes has been reached. Retry tomorrow in UTC.");
  return reuse(created);
}

export async function uploadArtifact(principal: HarnessPrincipal, id: string, key: string, bytes: Uint8Array, contentType: string) {
  const { report } = await owned(principal, id);
  const [asset] = await db.select().from(harnessArtifacts).where(and(eq(harnessArtifacts.inspectionId, id), eq(harnessArtifacts.key, key))).limit(1);
  if (!asset) throw new ApiError(404, "artifact_not_found", "Artifact is not in this inspection's manifest.");
  verifyArtifact(asset, bytes, contentType);
  if (asset.uploadedAt) return { key: asset.key, uploaded: true, mediaUrl: `${env.appUrl.replace(/\/$/, "")}/r/${report.slug}/assets/${asset.id}` };
  if (report.status !== "draft") throw new ApiError(409, "inspection_finalized", "This inspection no longer accepts artifacts.");
  await storeArtifact(asset.pathname, asset, bytes);
  await db.update(harnessArtifacts).set({ uploadedAt: new Date() }).where(eq(harnessArtifacts.id, asset.id));
  return { key: asset.key, uploaded: true, mediaUrl: `${env.appUrl.replace(/\/$/, "")}/r/${report.slug}/assets/${asset.id}` };
}

export async function finalizeInspection(principal: HarnessPrincipal, id: string, raw: unknown) {
  const input = parse(finalizeInspectionSchema, raw);
  const { inspection, report } = await owned(principal, id);
  const resultHash = sha256(canonicalJson(input));
  const assertRetry = (hash: string | null) => {
    if (hash && hash !== resultHash) throw new ApiError(409, "result_conflict", "This inspection already contains a different result. Edit it on the site or create a new intake.");
  };
  assertRetry(inspection.resultHash);
  if (inspection.resultHash) return getInspection(principal, id);
  if (report.status !== "draft") throw new ApiError(409, "invalid_inspection_state", "Only a draft inspection can receive its result.");
  if (Math.abs(input.transcript.durationSec - inspection.harness.durationSec) > 0.05)
    throw invalid("Transcript duration must match the source duration declared at intake.");
  const assets = await db.select().from(harnessArtifacts).where(eq(harnessArtifacts.inspectionId, id));
  if (assets.some(a => !a.uploadedAt)) throw new ApiError(409, "artifacts_incomplete", "Upload every manifest artifact before submitting the result.");
  const byKey = new Map(assets.map(a => [a.key, a]));
  const image = (key: string) => {
    const asset = byKey.get(key);
    if (!asset || asset.kind !== "image") throw invalid(`Artifact ${key} must be an image from this inspection's manifest.`);
    return asset;
  };
  const cover = input.coverArtifactKey ? image(input.coverArtifactKey) : null;
  const rendered = input.renderedArtifactKey ? byKey.get(input.renderedArtifactKey) : null;
  if (input.renderedArtifactKey && (!rendered || rendered.kind !== "pdf")) throw invalid("renderedArtifactKey must reference a PDF in this inspection's manifest.");
  const newFindings = input.findings.map((f, i) => ({ ...f, id: randomUUID(), orderIndex: i }));
  const newMedia = newFindings.flatMap(f => f.artifactKeys.map((key, i) => {
    const asset = image(key);
    return { id: randomUUID(), findingId: f.id, orderIndex: i, url: `/r/${report.slug}/assets/${asset.id}`, timestampSec: f.timestampSec ?? null, caption: f.title };
  }));
  // The site review/publish flow expects access credentials before publishing.
  // They remain absent from API responses until the report is explicitly ready.
  const password = randomBytes(15).toString("base64url");
  const passwordHash = await hashPassword(password);
  await db.execute(sql`
    WITH changed_report AS (
      UPDATE report SET password_hash = ${passwordHash}, password_hint = ${password}, status = 'review', status_message = 'Processed in your AI harness. Ready for review.',
        transcript = ${JSON.stringify(input.transcript)}::jsonb, analysis = ${JSON.stringify(input.analysis)}::jsonb,
        cover_image_url = ${cover ? `/r/${report.slug}/assets/${cover.id}` : null}, updated_at = now()
      WHERE id = ${report.id} AND user_id = ${principal.userId} AND source = 'harness' AND status = 'draft'
      RETURNING id
    ), changed_inspection AS (
      UPDATE harness_inspection SET result_hash = ${resultHash}, processing = ${JSON.stringify(input.processing)}::jsonb,
        rendered_artifact_id = ${rendered?.id ?? null}
      FROM changed_report WHERE harness_inspection.id = ${id} AND harness_inspection.report_id = changed_report.id
      RETURNING harness_inspection.id
    ), new_findings AS (
      INSERT INTO finding (id, report_id, order_index, section, title, severity, what_we_found, what_it_means, what_to_do, glossary, location, cost_band, timestamp_sec, timestamp_end_sec, transcript_quote)
      SELECT f.id, r.id, f."orderIndex", f.section, f.title, f.severity, f."whatWeFound", f."whatItMeans", f."whatToDo", f.glossary, f.location, f."costBand", f."timestampSec", f."timestampEndSec", f."transcriptQuote"
      FROM changed_report r, jsonb_to_recordset(${JSON.stringify(newFindings)}::jsonb)
        AS f(id text, "orderIndex" integer, section text, title text, severity text, "whatWeFound" text, "whatItMeans" text, "whatToDo" text, glossary jsonb, location text, "costBand" text, "timestampSec" real, "timestampEndSec" real, "transcriptQuote" text)
      RETURNING id
    ), new_media AS (
      INSERT INTO media (id, report_id, finding_id, order_index, type, url, timestamp_sec, caption, source)
      SELECT m.id, ${report.id}, m."findingId", m."orderIndex", 'image', m.url, m."timestampSec", m.caption, 'harness'
      FROM jsonb_to_recordset(${JSON.stringify(newMedia)}::jsonb)
        AS m(id text, "findingId" text, "orderIndex" integer, url text, "timestampSec" real, caption text)
      JOIN new_findings f ON f.id = m."findingId" RETURNING id
    ) SELECT id FROM changed_inspection`);
  const completed = await owned(principal, id);
  assertRetry(completed.inspection.resultHash);
  if (!completed.inspection.resultHash) throw new ApiError(409, "invalid_inspection_state", "The report changed while importing. Reload its status before retrying.");
  return getInspection(principal, id);
}

export async function publishInspection(principal: HarnessPrincipal, id: string, raw: unknown) {
  parse(publishInspectionSchema, raw);
  const { inspection, report } = await owned(principal, id);
  if (report.status === "ready") return getInspection(principal, id);
  if (!inspection.resultHash || report.status !== "review") throw new ApiError(409, "review_required", "Submit the result and review it before publishing.");
  const password = report.passwordHint || randomBytes(15).toString("base64url");
  const passwordHash = report.passwordHash || await hashPassword(password);
  await db.update(reports).set({ status: "ready", statusMessage: null, passwordHash, passwordHint: password, publishedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(reports.id, report.id), eq(reports.userId, principal.userId), eq(reports.source, "harness"), eq(reports.status, "review")));
  return getInspection(principal, id);
}
