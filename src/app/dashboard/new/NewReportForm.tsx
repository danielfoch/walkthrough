"use client";

import Link from "next/link";
import { ConsentFields } from "@/components/legal/ConsentFields";
import { consentFormPayload } from "@/lib/legal";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { checkoutUrl } from "@/lib/checkout-response";
import { parseRecipientEmails } from "@/lib/recipients";
import { validateVideoSelection, videoContentType, MAX_REPORT_VIDEOS } from "@/lib/video-uploads";
import { VideoUploadList, type UploadVideo } from "./VideoUploadList";

const field = "w-full rounded-lg border border-[var(--color-rule)] bg-white px-3.5 py-2.5 text-sm outline-none placeholder:text-[var(--color-ink-faint)] focus:border-[var(--color-ink)] focus:ring-2 focus:ring-[var(--color-ink)]/10";
const label = "block text-[12.5px] font-medium text-[var(--color-ink-soft)] mb-1.5";

async function post(url: string, body?: unknown) {
  const response = await fetch(url, { method: "POST", ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Could not save your videos. Please try again.");
  return result;
}

export function NewReportForm() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<"idle" | "creating" | "uploading" | "saving-order" | "checkout">("idle");
  const [error, setError] = useState<string | null>(null);
  const [videos, setVideos] = useState<UploadVideo[]>([]);
  const [reportId, setReportId] = useState<string | null>(null);
  const [clientEmail, setClientEmail] = useState("");
  const [reordering, setReordering] = useState(false);
  const [finalized, setFinalized] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const attempted = useRef(new Set<string>());
  const stored = useRef(new Set<string>());
  const submitting = useRef(false);
  const recipients = parseRecipientEmails(clientEmail);
  const busy = phase !== "idle";
  const allUploaded = videos.length > 0 && videos.every(video => video.status === "uploaded");

  function chooseFiles(files: FileList | null) {
    if (!files?.length) return;
    const additions = Array.from(files).map(file => ({ id: crypto.randomUUID(), name: file.name, contentType: videoContentType(file), sizeBytes: file.size, file, status: "pending" as const, progress: 0 }));
    const parsed = validateVideoSelection([...videos, ...additions]);
    if (!parsed.ok) { setError(parsed.error); return; }
    setVideos([...videos, ...additions] as UploadVideo[]);
    setError(null);
  }

  async function saveVideoOrder(next: UploadVideo[]) {
    setVideos(next);
    if (!allUploaded || !reportId) return;
    setPhase("saving-order");
    setOrderError(null);
    try { await post(`/api/reports/${reportId}/videos/finish`, { order: next.map(video => video.id) }); }
    catch (err) { setOrderError(err instanceof Error ? err.message : "Could not save the video order. Please retry."); }
    finally { setPhase("idle"); }
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || reordering || orderError) return;
    setError(null);
    if (!recipients.ok) { setError(recipients.error); return; }
    const selection = validateVideoSelection(videos);
    if (!selection.ok) { setError(selection.error); return; }
    const formData = new FormData(event.currentTarget);
    const payload = { ...Object.fromEntries(formData.entries()), ...consentFormPayload(formData) };
    const updateVideo = (id: string, patch: Partial<UploadVideo>) => setVideos(current => current.map(video => video.id === id ? { ...video, ...patch } : video));
    submitting.current = true;
    try {
      let id = reportId;
      if (!id) {
        setPhase("creating");
        const report = await post("/api/reports", { ...payload, clientEmail: recipients.normalized });
        id = report.id as string;
        // Keep the report even if a later file or checkout request fails.
        setReportId(id);
      }
      if (!allUploaded) {
        setPhase("uploading");
        const batch = await post(`/api/reports/${id}/videos`, { videos: selection.videos }) as { videos: { id: string; pathname: string }[] };
        for (const video of videos) {
          if (video.status === "uploaded") continue;
          const ticket = batch.videos.find(ticket => ticket.id === video.id);
          if (!ticket) throw new Error("A video upload could not be prepared. Please retry.");
          const completeUrl = `/api/reports/${id}/videos/${video.id}/complete`;
          updateVideo(video.id, { status: "uploading" });
          // The storage write may have succeeded even if its response was lost.
          // Check before retrying, and never resend a known successful upload.
          if (attempted.current.has(video.id) && !stored.current.has(video.id)) {
            try { await post(completeUrl); stored.current.add(video.id); }
            catch { /* A failed upload still needs to send the file. */ }
          }
          if (!stored.current.has(video.id)) {
            attempted.current.add(video.id);
            await upload(ticket.pathname, video.file, {
              access: "public", contentType: video.contentType,
              handleUploadUrl: "/api/blob/report-video", clientPayload: JSON.stringify({ reportId: id, clipId: video.id }),
              multipart: true,
              onUploadProgress: ({ percentage }) => updateVideo(video.id, { progress: percentage }),
            });
            stored.current.add(video.id);
          }
          await post(completeUrl);
          updateVideo(video.id, { status: "uploaded", progress: 100 });
        }
        // Give the inspector a review/reorder step after every video has landed.
        return;
      }
      setPhase("checkout");
      if (!finalized) {
        await post(`/api/reports/${id}/videos/finish`, { order: videos.map(video => video.id) });
        setFinalized(true);
      }
      const checkout = await fetch(`/api/reports/${id}/checkout`, { method: "POST" });
      window.location.href = await checkoutUrl(checkout);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please retry.");
      setVideos(current => current.map(video => video.status === "uploading" ? { ...video, status: "pending" } : video));
    } finally {
      submitting.current = false;
      setPhase("idle");
    }
  }

  return <form onSubmit={onSubmit} className="mt-8 max-w-lg space-y-6">
    <fieldset disabled={busy || !!reportId} className="space-y-5">
      <div><label className={label} htmlFor="propertyAddress">Property address</label><input id="propertyAddress" name="propertyAddress" required placeholder="42 Maple Street" className={field} /></div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div><label className={label} htmlFor="propertyCity">City</label><input id="propertyCity" name="propertyCity" placeholder="Ottawa" className={field} /></div>
        <div><label className={label} htmlFor="propertyRegion">Province / state</label><input id="propertyRegion" name="propertyRegion" placeholder="ON" className={field} /></div>
        <div><label className={label} htmlFor="propertyPostal">Postal / ZIP</label><input id="propertyPostal" name="propertyPostal" placeholder="K1A 0B1" className={field} /></div>
      </div>
      <div><label className={label} htmlFor="clientName">Client name</label><input id="clientName" name="clientName" placeholder="Jordan Reyes" className={field} /></div>
      <div>
        <label className={label} htmlFor="clientEmail">Client emails</label>
        <input id="clientEmail" name="clientEmail" type="email" multiple value={clientEmail} onChange={event => setClientEmail(event.target.value)}
          placeholder="jordan@email.com, alex@email.com" className={field} aria-invalid={!recipients.ok} aria-describedby={`client-email-help${!recipients.ok ? " client-email-error" : ""}`} />
        <p id="client-email-help" className="mt-2 text-[12px] text-[var(--color-ink-soft)]">Separate email addresses with commas. Leave blank to share the report yourself.</p>
        {!recipients.ok && <p id="client-email-error" role="alert" className="mt-2 text-[12px] text-[var(--color-sev-safety)]">{recipients.error}</p>}
      </div>
      <div><label className={label} htmlFor="inspectionDate">Inspection date</label><input id="inspectionDate" name="inspectionDate" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className={field} /></div>
    </fieldset>

    <section className="space-y-3" aria-label="Walkthrough videos">
      <div>
        <h2 className={label}>Walkthrough videos</h2>
        <p className="text-[12.5px] leading-relaxed text-[var(--color-ink-soft)]">Up to 10 videos, 3 GB total. Findings and photos will follow the video order shown below.</p>
      </div>
      {!reportId && <>
        <button type="button" disabled={busy || reordering || videos.length >= MAX_REPORT_VIDEOS} onClick={() => fileRef.current?.click()}
          className="flex w-full items-center gap-3 rounded-lg border border-dashed border-[var(--color-rule)] bg-white px-4 py-5 text-left transition hover:border-[var(--color-ink-faint)] disabled:opacity-60">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="shrink-0 text-[var(--color-ink-faint)]" aria-hidden><path d="m16 13 5.2 3.1a.5.5 0 0 0 .8-.4V8.3a.5.5 0 0 0-.8-.4L16 11" /><rect x="2" y="6" width="14" height="12" rx="2" /></svg>
          <span><span className="block text-[14px] font-medium">{videos.length ? "Add videos" : "Choose videos"}</span><span className="block text-[12.5px] text-[var(--color-ink-faint)]">MP4 or MOV, straight from your phone</span></span>
        </button>
        <input ref={fileRef} type="file" multiple accept="video/mp4,video/quicktime,video/x-m4v,video/webm,video/mpeg,.mp4,.mov,.m4v,.webm,.mpg,.mpeg" className="sr-only" aria-label="Choose walkthrough videos"
          disabled={busy || reordering} onChange={event => { chooseFiles(event.target.files); event.target.value = ""; }} />
      </>}
      {videos.length > 0 && <VideoUploadList videos={videos} onChange={next => void saveVideoOrder(next)} reordering={reordering} onReorderingChange={setReordering} disabled={busy || finalized || !!orderError || (!!reportId && !allUploaded)} removable={!reportId} />}
      {orderError && <div role="alert" className="text-[13px] text-[var(--color-sev-safety)]"><p>{orderError}</p><button type="button" className="mt-2 underline" onClick={() => void saveVideoOrder(videos)}>Retry saving order</button></div>}
      <p role="status" className="text-[12px] leading-relaxed text-[var(--color-ink-soft)]">
        {phase === "saving-order" ? "Saving video order…" : busy && !allUploaded ? "Keep this tab open until all uploads finish." : allUploaded ? (finalized ? "Your videos and order are saved." : "All videos uploaded. Review their order before continuing to payment. Changes to the order save automatically.") : "Select all videos before uploading. You can reorder them afterward."}
      </p>
    </section>

    {!reportId ? (
      <fieldset disabled={busy}><ConsentFields /></fieldset>
    ) : (
      <p className="text-[12.5px] text-[var(--color-ink-soft)]">
        Your terms acceptance and model-improvement choice are saved.
        {" "}<Link href={`/dashboard/reports/${reportId}`} className="underline">Manage this report’s consent</Link>.
      </p>
    )}

    {error && <p role="alert" className="text-[13px] text-[var(--color-sev-safety)]">{error}</p>}
    <div className="flex items-center gap-3">
      <button type="submit" disabled={busy || reordering || !!orderError || !recipients.ok || !videos.length}
        className="rounded-lg bg-[var(--color-ink)] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-black disabled:opacity-60">
        {phase === "creating" ? "Creating…" : phase === "uploading" ? "Uploading…" : phase === "checkout" ? "Opening checkout…" : allUploaded ? "Continue to payment" : reportId ? "Retry uploads" : "Upload videos"}
      </button>
      <button type="button" disabled={busy || !!orderError} onClick={() => router.push("/dashboard")} className="text-[13px] text-[var(--color-ink-soft)] transition hover:text-[var(--color-ink)] disabled:opacity-60">Cancel</button>
    </div>
  </form>;
}
