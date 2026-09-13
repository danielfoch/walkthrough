import "server-only";
import { hasAcceptedTerms } from "./legal";
import { head } from "@vercel/blob";
import { and, asc, eq, sql } from "drizzle-orm";
import { db, clips, reports } from "./db";
import { validateVideoSelection } from "./video-uploads";

export class VideoUploadError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

async function ownedDraft(reportId: string, userId: string) {
  const [report] = await db.select().from(reports).where(and(eq(reports.id, reportId), eq(reports.userId, userId)));
  if (!report || report.source !== "web") throw new VideoUploadError("Report not found.", 404);
  if (!["draft", "uploaded"].includes(report.status) || report.paidAt) {
    throw new VideoUploadError("This report has already been submitted for payment or processing.", 409);
  }
  if (!hasAcceptedTerms(report)) throw new VideoUploadError("Accept the terms from this report in your dashboard before uploading.", 409);
  return report;
}

async function ownedClip(reportId: string, clipId: string, userId: string) {
  await ownedDraft(reportId, userId);
  const [clip] = await db.select().from(clips).where(and(eq(clips.id, clipId), eq(clips.reportId, reportId), eq(clips.stepKey, "web-upload")));
  if (!clip) throw new VideoUploadError("Video not found.", 404);
  return clip;
}

/** Reserve the entire batch before signing any uploads, including on concurrent retries. */
export async function registerReportVideos(reportId: string, userId: string, raw: unknown) {
  const parsed = validateVideoSelection(raw);
  if (!parsed.ok) throw new VideoUploadError(parsed.error);
  const report = await ownedDraft(reportId, userId);
  const total = parsed.videos.reduce((sum, video) => sum + video.sizeBytes, 0);
  const extensions: Record<string, string> = { "video/mp4": "mp4", "video/quicktime": "mov", "video/x-m4v": "m4v", "video/webm": "webm", "video/mpeg": "mpeg" };
  const requested = parsed.videos.map((video, index) => ({
    ...video, orderIndex: index, pathname: `reports/${reportId}/clips/${video.id}.${extensions[video.contentType]}`,
  }));
  if (report.videoSizeBytes === null && !report.videoUrl) {
    // One SQL statement keeps the reservation and clip rows atomic on Neon HTTP.
    // The conditional update also serializes simultaneous registrations.
    await db.execute(sql`
      with reserved as (
        update report set video_size_bytes = ${total}, updated_at = now()
        where id = ${reportId} and user_id = ${userId} and source = 'web'
          and status = 'draft' and paid_at is null and video_size_bytes is null and video_url is null
          and not exists (select 1 from clip where report_id = ${reportId})
        returning id
      ), requested as (
        select * from jsonb_to_recordset(${JSON.stringify(requested)}::jsonb)
        as v(id text, name text, "contentType" text, "sizeBytes" bigint, "orderIndex" integer, pathname text)
      )
      insert into clip (id, report_id, order_index, step_key, step_label, pathname, content_type, size_bytes)
      select v.id, reserved.id, v."orderIndex", 'web-upload', v.name, v.pathname, v."contentType", v."sizeBytes"
      from requested v cross join reserved
    `);
  }
  const saved = await db.select().from(clips).where(eq(clips.reportId, reportId)).orderBy(asc(clips.orderIndex));
  if (saved.length !== requested.length || !requested.every(video => saved.some(clip =>
    clip.id === video.id && clip.stepKey === "web-upload" && clip.stepLabel === video.name &&
    clip.sizeBytes === video.sizeBytes && clip.contentType === video.contentType && clip.pathname === video.pathname
  ))) throw new VideoUploadError("This report already has a different video selection. The files must match the original upload.", 409);
  return saved.map(clip => ({ id: clip.id, pathname: clip.pathname }));
}

export async function reportVideoUploadPolicy(reportId: string, clipId: string, userId: string, pathname: string) {
  const clip = await ownedClip(reportId, clipId, userId);
  if (clip.pathname !== pathname) throw new VideoUploadError("Video upload path does not match.");
  if (clip.uploadedAt) throw new VideoUploadError("This video is already uploaded.", 409);
  return {
    allowedContentTypes: [clip.contentType!], maximumSizeInBytes: clip.sizeBytes!,
    addRandomSuffix: false, allowOverwrite: false,
  };
}

/** Verify the blob ourselves; browser-provided URLs, sizes and completion flags are never trusted. */
export async function confirmReportVideo(reportId: string, clipId: string, userId: string) {
  const clip = await ownedClip(reportId, clipId, userId);
  if (!clip.uploadedAt || !clip.url) {
    let blob;
    try { blob = await head(clip.pathname); }
    catch { throw new VideoUploadError("Video is not available in storage yet. Retry the upload.", 409); }
    if (blob.size !== clip.sizeBytes) throw new VideoUploadError("The uploaded video size does not match the selected file.");
    if (blob.pathname !== clip.pathname || blob.contentType !== clip.contentType) {
      throw new VideoUploadError("The uploaded video format or path does not match the selected file.");
    }
    await db.update(clips).set({ url: blob.url, uploadedAt: new Date() }).where(and(eq(clips.id, clip.id), eq(clips.reportId, reportId)));
  }
  const batch = await db.select().from(clips).where(eq(clips.reportId, reportId)).orderBy(asc(clips.orderIndex));
  if (batch.every(video => video.url && video.uploadedAt)) {
    const report = await ownedDraft(reportId, userId);
    // A completed batch must be reachable for payment from the dashboard even
    // if the inspector closes this tab before reviewing its order.
    if (report.status === "draft") await finalizeReportVideos(reportId, userId, batch.map(video => video.id), true);
  }
  return { id: clip.id };
}

export async function finalizeReportVideos(reportId: string, userId: string, rawOrder: unknown, initialOnly = false) {
  await ownedDraft(reportId, userId);
  const saved = await db.select().from(clips).where(eq(clips.reportId, reportId));
  if (!Array.isArray(rawOrder) || rawOrder.length !== saved.length || new Set(rawOrder).size !== saved.length ||
    !rawOrder.every(id => typeof id === "string" && saved.some(clip => clip.id === id && clip.stepKey === "web-upload"))) {
    throw new VideoUploadError("The video order must include every selected video exactly once.");
  }
  const parsed = validateVideoSelection(saved.map(clip => ({ id: clip.id, name: clip.stepLabel, contentType: clip.contentType, sizeBytes: clip.sizeBytes })));
  if (!parsed.ok) throw new VideoUploadError(parsed.error);
  if (saved.some(clip => !clip.url || !clip.uploadedAt)) throw new VideoUploadError("Wait for every video to finish uploading.", 409);
  const first = saved.find(clip => clip.id === rawOrder[0])!;
  const total = saved.reduce((sum, clip) => sum + clip.sizeBytes!, 0);
  // Both the persisted order and the checkout-ready report change together.
  // The status condition prevents a late request reordering a submitted report.
  const result = await db.execute(sql`
    with finalized as (
      update report set video_url = ${first.url}, video_pathname = ${first.pathname},
        video_size_bytes = ${total}, status = 'uploaded', updated_at = now()
      where id = ${reportId} and user_id = ${userId} and paid_at is null
        and ${initialOnly ? sql`status = 'draft'` : sql`status in ('draft', 'uploaded')`}
      returning id
    ), ordered as (
      select value as id, ordinality - 1 as position from jsonb_array_elements_text(${JSON.stringify(rawOrder)}::jsonb) with ordinality
    )
    update clip set order_index = ordered.position from ordered, finalized
    where clip.id = ordered.id and clip.report_id = finalized.id returning clip.id
  `);
  // A concurrent final confirmation may have already made the batch available.
  // It must not overwrite a subsequent inspector reorder with its old snapshot.
  if (!initialOnly && result.rows.length !== saved.length) throw new VideoUploadError("This report has already been submitted for payment or processing.", 409);
  return { id: reportId };
}
