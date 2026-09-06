"use client";

import { useEffect, useRef } from "react";
import { LINES, SAMPLE, timecode } from "./script";

/** Pixels of rail per second of narration. The track is a timeline, not a paragraph. */
export const PX_PER_SEC = 64;

/**
 * The signature move's rail. A fixed strip along the bottom edge: the sample
 * walkthrough's timecode, the narration travelling under a caret, and a count
 * of findings passed. Scroll is the playhead: time is the peak act's progress.
 *
 * Everything visible is written from one rAF loop with transforms and text
 * only, and the rendered state is published on data-sc-verify-state so the
 * verification harness can see the rail changing during the silence act.
 */
export function TranscriptRail() {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const tc = useRef<HTMLSpanElement>(null);
  const count = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.classList.toggle("rail--static", reduced);
    if (reduced) {
      el.classList.add("rail--on");
      el.setAttribute("data-sc-verify-state", "static");
      return;
    }

    // Sentences are anchored by time but must not overprint: lay them out
    // left to right with a gap, then map time onto the measured positions so
    // the caret still reaches each sentence exactly at its timecode.
    const spans = Array.from(el.querySelectorAll<HTMLElement>("[data-t]"));
    const anchors: { t: number; x: number }[] = [];
    const layout = () => {
      let x = 0;
      anchors.length = 0;
      for (const sp of spans) {
        const t = Number(sp.dataset.t);
        const left = Math.max(t * PX_PER_SEC, x);
        sp.style.left = `${left}px`;
        anchors.push({ t, x: left });
        x = left + sp.offsetWidth + 40;
      }
      anchors.push({ t: SAMPLE.durationSec, x });
    };
    layout();
    document.fonts?.ready.then(layout);
    window.addEventListener("resize", layout);
    const xAt = (t: number) => {
      for (let i = 0; i < anchors.length - 1; i++) {
        const a = anchors[i], b = anchors[i + 1];
        if (t <= b.t) return a.x + ((t - a.t) / Math.max(1e-6, b.t - a.t)) * (b.x - a.x);
      }
      return anchors[anchors.length - 1]?.x ?? 0;
    };

    let raf = 0;
    let last = "";
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const lift = document.getElementById("lift");
      const silence = document.getElementById("silence");
      const close = document.getElementById("close");
      if (!lift || !silence || !close || !track.current || !tc.current || !count.current) return;

      const vh = window.innerHeight;
      const sTop = silence.getBoundingClientRect().top;
      const cTop = close.getBoundingClientRect().top;
      const on = sTop < vh * 0.85;
      const record = cTop < vh * 0.6;

      const p = Math.min(1, Math.max(0, parseFloat(getComputedStyle(lift).getPropertyValue("--sc-p")) || 0));
      const t = p * SAMPLE.durationSec;
      const n = LINES.filter((l) => l.callout && l.t <= t).length;

      const caretX = el.clientWidth * 0.34;
      track.current.style.transform = `translate3d(${Math.round(caretX - xAt(t))}px,0,0)`;
      tc.current.textContent = timecode(t);
      count.current.textContent = `${n} ${n === 1 ? "finding" : "findings"}`;

      el.classList.toggle("rail--on", on);
      el.classList.toggle("rail--record", record);
      for (const s of el.querySelectorAll<HTMLElement>("[data-t]")) {
        s.classList.toggle("is-past", Number(s.dataset.t) <= t);
      }

      const state = `t=${Math.round(t)};n=${n};on=${on ? 1 : 0};rec=${record ? 1 : 0}`;
      if (state !== last) {
        el.setAttribute("data-sc-verify-state", state);
        last = state;
      }
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", layout); };
  }, []);

  return (
    <div ref={root} className="rail" aria-hidden="true" data-sc-verify-state="t=0;n=0;on=0;rec=0">
      <div className="rail__inner">
        <span className="rail__tc" ref={tc}>0:00</span>
        <div className="rail__window">
          <div className="rail__track" ref={track}>
            {LINES.map((l) => (
              <span key={l.t} className={`rail__line${l.callout ? " rail__line--callout" : ""}`} data-t={l.t}>
                {l.callout ? <b>{l.callout}</b> : null}
                {l.text}
              </span>
            ))}
          </div>
          <span className="rail__caret" />
        </div>
        <span className="rail__count" ref={count}>0 findings</span>
        <span className="rail__record">{SAMPLE.findings} findings · {SAMPLE.findings} photos · {timecode(SAMPLE.durationSec)} of narration</span>
        <span className="rail__static">Sample walkthrough · {timecode(SAMPLE.durationSec)} · {SAMPLE.findings} findings</span>
      </div>
    </div>
  );
}
