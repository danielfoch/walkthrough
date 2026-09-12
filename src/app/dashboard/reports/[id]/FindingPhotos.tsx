"use client";

import { useEffect, useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import type { MediaItem } from "@/lib/db/schema";
import { attachFindingPhoto } from "./actions";
import { useEditingBlock } from "./ReportEditingState";

type PendingPhoto = {
  id: string; file: File; preview: string; pathname?: string; error?: string; progress: number;
};
const types = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const previewClass = "aspect-[4/3] w-full rounded-md object-cover ring-1 ring-[var(--color-rule)]";

export function FindingPhotos({ reportId, findingId, media, disabled }: {
  reportId: string; findingId: string; media: MediaItem[]; disabled: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const urls = useRef(new Set<string>());
  const busyRef = useRef(false);
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const [attached, setAttached] = useState<MediaItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [validation, setValidation] = useState<string | null>(null);
  useEditingBlock(`photos-${findingId}`, pending.length ? (busy ? "Wait for photo uploads to finish." : "Retry or remove the photos that couldn't upload.") : null);
  useEffect(() => {
    const previews = urls.current;
    return () => { for (const url of previews) URL.revokeObjectURL(url); };
  }, []);

  const photos = [...new Map([...media, ...attached].filter(m => m.url).map(m => [m.id, m])).values()]
    .sort((a, b) => a.orderIndex - b.orderIndex);
  const update = (id: string, patch: Partial<PendingPhoto>) => setPending(items => items.map(p => p.id === id ? { ...p, ...patch } : p));
  function discard(photo: PendingPhoto) {
    URL.revokeObjectURL(photo.preview);
    urls.current.delete(photo.preview);
    setPending(items => items.filter(p => p.id !== photo.id));
  }

  async function send(items: PendingPhoto[]) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    for (const photo of items) {
      update(photo.id, { error: undefined });
      try {
        let pathname = photo.pathname;
        if (!pathname) {
          const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" }[photo.file.type];
          const blob = await upload(`finding-photos/${reportId}/${findingId}/${photo.id}.${extension}`, photo.file, {
            access: "public", handleUploadUrl: "/api/blob/finding-photo",
            clientPayload: JSON.stringify({ reportId, findingId }),
            contentType: photo.file.type,
            onUploadProgress: ({ percentage }) => update(photo.id, { progress: Math.round(percentage) }),
          });
          pathname = blob.pathname;
          update(photo.id, { pathname });
        }
        const result = await attachFindingPhoto(reportId, findingId, pathname);
        if (!result.ok || !result.photo) throw new Error(!result.ok ? result.error : "Couldn't attach photo.");
        setAttached(current => [...current, result.photo!]);
        discard(photo);
      } catch (error) {
        update(photo.id, { error: error instanceof Error ? error.message : "Upload failed. Check your connection and retry." });
      }
    }
    busyRef.current = false;
    setBusy(false);
  }

  function choose(files: FileList | null) {
    if (!files || busyRef.current) return;
    const accepted: PendingPhoto[] = [];
    const rejected: string[] = [];
    for (const file of Array.from(files)) {
      if (!types.includes(file.type) || file.size === 0 || file.size > 10 * 1024 * 1024) {
        rejected.push(file.name);
        continue;
      }
      const preview = URL.createObjectURL(file);
      urls.current.add(preview);
      accepted.push({ id: crypto.randomUUID(), file, preview, progress: 0 });
    }
    setValidation(rejected.length ? `${rejected.join(", ")}: choose JPG, PNG, WebP or GIF photos up to 10 MB each.` : null);
    setPending(current => [...current, ...accepted]);
    if (accepted.length) void send(accepted);
  }

  return (
    <div className="space-y-2">
      {photos.map((photo, index) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={photo.id} src={photo.posterUrl ?? photo.url} alt={`Finding photo ${index + 1}`} className={previewClass} />
      ))}
      {!photos.length && !pending.length && (
        <div className="flex aspect-[4/3] w-full items-center justify-center rounded-md bg-[var(--color-rule-soft)] text-[11px] text-[var(--color-ink-faint)]">No photo</div>
      )}
      {pending.map(photo => (
        <div key={photo.id} className="space-y-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.preview} alt={photo.file.name} className={`${previewClass} ${photo.error ? "opacity-50" : "opacity-75"}`} />
          <p role="status" className={`break-words text-[11px] ${photo.error ? "text-[var(--color-sev-safety)]" : "text-[var(--color-ink-faint)]"}`}>
            {photo.error ?? (photo.progress === 100 ? "Saving photo…" : `Uploading ${photo.progress}%`)}
          </p>
          {photo.error && <div className="flex gap-3 text-[11px]">
            <button type="button" disabled={busy || disabled} onClick={() => void send([photo])} className="underline disabled:opacity-50">Retry</button>
            <button type="button" disabled={busy || disabled} onClick={() => discard(photo)} className="underline disabled:opacity-50">Remove</button>
          </div>}
        </div>
      ))}
      <input ref={input} type="file" multiple accept={types.join(",")} className="sr-only" tabIndex={-1} aria-label="Upload finding photos" disabled={busy || disabled}
        onChange={e => { choose(e.target.files); e.target.value = ""; }} />
      <button type="button" disabled={busy || disabled} onClick={() => input.current?.click()}
        className="w-full rounded-md border border-[var(--color-rule)] px-2 py-1.5 text-[11.5px] font-medium text-[var(--color-ink-soft)] transition hover:border-[var(--color-ink-faint)] disabled:opacity-50">
        {busy ? "Uploading…" : "Add photos"}
      </button>
      <p className="text-[10px] leading-relaxed text-[var(--color-ink-faint)]">Select multiple photos.<br />Up to 10 MB each.</p>
      {validation && <p role="alert" className="break-words text-[11px] text-[var(--color-sev-safety)]">{validation}</p>}
    </div>
  );
}
