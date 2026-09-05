"use client";

import { useCallback, useEffect, useState } from "react";

export type LightboxImage = { url: string; caption: string | null; title: string };

/**
 * Photographs are the evidence in an inspection report, so they need to open
 * large. Keyboard and swipe navigation included — most clients read this on a
 * phone.
 */
export function Lightbox({
  images,
  openIndex,
  onClose,
}: {
  images: LightboxImage[];
  openIndex: number | null;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(openIndex ?? 0);
  const [touchStart, setTouchStart] = useState<number | null>(null);

  useEffect(() => {
    if (openIndex !== null) setIndex(openIndex);
  }, [openIndex]);

  const prev = useCallback(() => setIndex((i) => (i - 1 + images.length) % images.length), [images.length]);
  const next = useCallback(() => setIndex((i) => (i + 1) % images.length), [images.length]);

  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", onKey);
    // Prevent the page behind the overlay from scrolling on touch devices.
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [openIndex, onClose, prev, next]);

  if (openIndex === null || !images.length) return null;
  const img = images[index];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-black/92 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={img.title}
      onClick={onClose}
      onTouchStart={(e) => setTouchStart(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchStart === null) return;
        const dx = e.changedTouches[0].clientX - touchStart;
        if (Math.abs(dx) > 50) (dx > 0 ? prev : next)();
        setTouchStart(null);
      }}
    >
      <div className="flex items-center justify-between px-4 py-3 text-white/70">
        <span className="text-xs tabular-nums">
          {index + 1} / {images.length}
        </span>
        <button
          onClick={onClose}
          aria-label="Close"
          className="rounded-full p-2 text-white/80 transition hover:bg-white/10 hover:text-white"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="flex flex-1 items-center justify-center px-2 pb-2">
        {images.length > 1 && (
          <button
            onClick={(e) => { e.stopPropagation(); prev(); }}
            aria-label="Previous photo"
            className="hidden shrink-0 rounded-full p-3 text-white/70 transition hover:bg-white/10 hover:text-white sm:block"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={img.url}
          alt={img.caption ?? img.title}
          className="max-h-[78vh] max-w-full rounded-lg object-contain"
          onClick={(e) => e.stopPropagation()}
        />

        {images.length > 1 && (
          <button
            onClick={(e) => { e.stopPropagation(); next(); }}
            aria-label="Next photo"
            className="hidden shrink-0 rounded-full p-3 text-white/70 transition hover:bg-white/10 hover:text-white sm:block"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        )}
      </div>

      <div className="px-6 pb-8 text-center" onClick={(e) => e.stopPropagation()}>
        <p className="text-sm font-medium text-white">{img.title}</p>
        {img.caption && <p className="mt-1 text-xs text-white/60">{img.caption}</p>}
      </div>
    </div>
  );
}
