"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { checkoutUrl } from "@/lib/checkout-response";

type Phase = "form" | "creating" | "uploading" | "checkout" | "error";

const field =
  "w-full rounded-lg border border-[var(--color-rule)] bg-white px-3.5 py-2.5 text-sm outline-none placeholder:text-[var(--color-ink-faint)] focus:border-[var(--color-ink)] focus:ring-2 focus:ring-[var(--color-ink)]/10";
const label = "block text-[12.5px] font-medium text-[var(--color-ink-soft)] mb-1.5";

export function NewReportForm() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>("form");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploadedReportId, setUploadedReportId] = useState<string | null>(null);

  const busy = phase === "creating" || phase === "uploading" || phase === "checkout";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!file && !uploadedReportId) {
      setError("Choose your walkthrough video first.");
      return;
    }

    const fd = new FormData(e.currentTarget);
    const payload = Object.fromEntries(fd.entries());

    try {
      let id = uploadedReportId;
      if (!id && file) {
        setPhase("creating");
        const created = await fetch("/api/reports", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!created.ok) throw new Error((await created.json()).error ?? "Could not create the report.");
        const report = (await created.json()) as { id: string };
        id = report.id;

        // Straight to blob storage from the browser — the file never passes
        // through a serverless function, so size is limited by the plan, not by
        // the 4.5 MB request body cap.
        setPhase("uploading");
        await upload(`walkthroughs/${id}/${file.name}`, file, {
          access: "public",
          handleUploadUrl: "/api/blob/upload",
          clientPayload: id,
          multipart: true,
          onUploadProgress: ({ percentage }) => setProgress(percentage),
        });
        // Keep this report if checkout needs a retry. Uploading again would
        // create a duplicate report and hit the same callback race.
        setUploadedReportId(id);
        setProgress(100);
      }

      setPhase("checkout");
      const checkout = await fetch(`/api/reports/${id}/checkout`, { method: "POST" });
      window.location.href = await checkoutUrl(checkout);
    } catch (err) {
      setPhase("error");
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 max-w-lg space-y-6">
      <fieldset disabled={busy || !!uploadedReportId} className="space-y-5">
        <div>
          <label className={label} htmlFor="propertyAddress">
            Property address
          </label>
          <input id="propertyAddress" name="propertyAddress" required placeholder="42 Maple Street" className={field} />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-1">
            <label className={label} htmlFor="propertyCity">City</label>
            <input id="propertyCity" name="propertyCity" placeholder="Ottawa" className={field} />
          </div>
          <div>
            <label className={label} htmlFor="propertyRegion">Province / state</label>
            <input id="propertyRegion" name="propertyRegion" placeholder="ON" className={field} />
          </div>
          <div>
            <label className={label} htmlFor="propertyPostal">Postal / ZIP</label>
            <input id="propertyPostal" name="propertyPostal" placeholder="K1A 0B1" className={field} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="clientName">Client name</label>
            <input id="clientName" name="clientName" placeholder="Jordan Reyes" className={field} />
          </div>
          <div>
            <label className={label} htmlFor="clientEmail">Client email</label>
            <input id="clientEmail" name="clientEmail" type="email" placeholder="jordan@email.com" className={field} />
          </div>
        </div>

        <div>
          <label className={label} htmlFor="inspectionDate">Inspection date</label>
          <input
            id="inspectionDate"
            name="inspectionDate"
            type="date"
            defaultValue={new Date().toISOString().slice(0, 10)}
            className={field}
          />
        </div>

        {/* Video */}
        <div>
          <span className={label}>Walkthrough video</span>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex w-full items-center gap-3 rounded-lg border border-dashed border-[var(--color-rule)] bg-white px-4 py-5 text-left transition hover:border-[var(--color-ink-faint)]"
          >
            <svg
              width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
              className="shrink-0 text-[var(--color-ink-faint)]" aria-hidden
            >
              <path d="m16 13 5.2 3.1a.5.5 0 0 0 .8-.4V8.3a.5.5 0 0 0-.8-.4L16 11" />
              <rect x="2" y="6" width="14" height="12" rx="2" />
            </svg>
            <span className="min-w-0 flex-1">
              {file ? (
                <>
                  <span className="block truncate text-[14px] font-medium">{file.name}</span>
                  <span className="block text-[12.5px] text-[var(--color-ink-faint)]">
                    {(file.size / 1024 / 1024).toFixed(0)} MB · tap to change
                  </span>
                </>
              ) : (
                <>
                  <span className="block text-[14px] font-medium">Choose a video</span>
                  <span className="block text-[12.5px] text-[var(--color-ink-faint)]">
                    MP4 or MOV, straight from your phone
                  </span>
                </>
              )}
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="video/*"
            className="sr-only"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>
      </fieldset>

      {(phase === "uploading" || uploadedReportId) && (
        <div>
          <div className="flex justify-between text-[12.5px] text-[var(--color-ink-soft)]">
            <span>{uploadedReportId ? "Upload complete" : "Uploading"}</span>
            <span className="tabular-nums">{progress.toFixed(0)}%</span>
          </div>
          <div role="progressbar" aria-label="Video upload" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--color-rule)]">
            <div
              className="h-full rounded-full bg-[var(--color-ink)] transition-[width] duration-200"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-2 text-[12px] text-[var(--color-ink-faint)]">
            {uploadedReportId ? "Your video is saved." : "Keep this tab open until the upload finishes."}
          </p>
        </div>
      )}

      {error && (
        <p role="alert" className="text-[13px] text-[var(--color-sev-safety)]">
          {error}
        </p>
      )}

      {error && uploadedReportId && (
        <p className="text-[13px] text-[var(--color-ink-soft)]">
          Your video is uploaded. Continue again to retry payment, or find this report in your dashboard.
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-[var(--color-ink)] px-5 py-2.5 text-[14px] font-medium text-white transition hover:bg-black disabled:opacity-60"
        >
          {phase === "creating" && "Creating…"}
          {phase === "uploading" && "Uploading…"}
          {phase === "checkout" && "Opening checkout…"}
          {(phase === "form" || phase === "error") && "Continue to payment"}
        </button>
        <button
          type="button"
          onClick={() => router.push("/dashboard")}
          className="text-[13px] text-[var(--color-ink-soft)] transition hover:text-[var(--color-ink)]"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
