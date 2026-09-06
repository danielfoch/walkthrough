"use client";

import { useEffect, useRef } from "react";
import { CARDS, timecode } from "./script";

/* Each card owns a window of the peak act's progress: lift in, hold, exit. */
const WINDOWS = [
  { lift: [0.05, 0.22], hold: 0.34, exit: 0.4 },
  { lift: [0.4, 0.57], hold: 0.68, exit: 0.74 },
  { lift: [0.74, 0.9], hold: 1.0, exit: 1.0 },
] as const;

const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * The lift. When the playhead reaches a callout, the sentence under the rail's
 * caret travels up into the card slot and the finding assembles around it:
 * the photo wipes in, then the severity, section and title arrive.
 *
 * Driven from the act's own --sc-p in page code; the engine is untouched.
 * Transform, opacity and clip-path only.
 */
export function Lift() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = root.current;
    const act = document.getElementById("lift");
    if (!stage || !act) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      stage.classList.add("lift--static");
      stage.setAttribute("data-sc-verify-state", "static");
      return;
    }

    const cards = Array.from(stage.querySelectorAll<HTMLElement>(".lcard"));
    const lines = cards.map((c) => c.querySelector<HTMLElement>(".lcard__line")!);
    const photos = cards.map((c) => c.querySelector<HTMLElement>(".lcard__photo")!);
    const metas = cards.map((c) => c.querySelector<HTMLElement>(".lcard__meta")!);

    // Where each sentence travels from: the rail's caret, measured against the
    // line's untransformed box at the moment the card enters its window. At
    // mount the rail is still off-screen and the stage is not yet pinned, so
    // measuring then would aim at the wrong place.
    const from: ({ dx: number; dy: number } | null)[] = cards.map(() => null);
    const measure = (i: number) => {
      const cr = document.querySelector<HTMLElement>(".rail__caret")?.getBoundingClientRect();
      const prevT = lines[i].style.transform;
      lines[i].style.transform = "none";
      const lr = lines[i].getBoundingClientRect();
      lines[i].style.transform = prevT;
      from[i] = cr ? { dx: cr.left - lr.left, dy: cr.top - lr.top } : { dx: 0, dy: window.innerHeight * 0.5 };
    };
    const forget = () => from.fill(null);
    window.addEventListener("resize", forget);

    let raf = 0;
    let last = "";
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const p = clamp01(parseFloat(getComputedStyle(act).getPropertyValue("--sc-p")) || 0);
      let active = -1;
      let activeU = 0;

      cards.forEach((card, i) => {
        const w = WINDOWS[i];
        const u = clamp01((p - w.lift[0]) / (w.lift[1] - w.lift[0]));
        const inWindow = p >= w.lift[0] && p < w.exit;
        const exiting = p >= w.hold && p < w.exit && w.exit < 1;
        const x = exiting ? clamp01((p - w.hold) / (w.exit - w.hold)) : 0;

        if (!inWindow) {
          card.style.opacity = "0";
          card.style.visibility = "hidden";
          from[i] = null;
          return;
        }
        card.style.visibility = "visible";
        if (!from[i]) measure(i);
        const f = from[i]!;
        card.style.opacity = String(1 - x);
        card.style.transform = `translate3d(0,${-24 * x}px,0)`;

        const e = easeOut(u);
        lines[i].style.transform = `translate3d(${f.dx * (1 - e)}px,${f.dy * (1 - e)}px,0) scale(${0.88 + 0.12 * e})`;
        const e2 = easeOut(clamp01((u - 0.3) / 0.7));
        photos[i].style.clipPath = `inset(${(1 - e2) * 100}% 0 0 0)`;
        const e3 = easeOut(clamp01((u - 0.55) / 0.45));
        metas[i].style.opacity = String(e3);
        metas[i].style.transform = `translate3d(0,${14 * (1 - e3)}px,0)`;
        if (u > 0) { active = i; activeU = u; }
      });

      const state = `card=${active};u=${activeU.toFixed(2)}`;
      if (state !== last) { stage.setAttribute("data-sc-verify-state", state); last = state; }
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", forget); };
  }, []);

  return (
    <div ref={root} className="lift__inner" data-sc-verify-state="card=-1;u=0.00">
      <p className="lift__hold" data-sc-cue="0 1 0 0.06">
        Every sentence you said on site. Found, timed, photographed.
      </p>

      <div className="lift__slot">
        {CARDS.map((c, i) => (
          <article key={c.callout} className={`lcard lcard--${c.severity}`} style={{ opacity: 0, visibility: "hidden" }}>
            <figure className="lcard__photo" style={{ clipPath: "inset(100% 0 0 0)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.photo} alt="" width={1600} height={1200} loading={i === 0 ? "eager" : "lazy"} />
              <figcaption>Pulled from the footage at {timecode(c.t)}</figcaption>
            </figure>
            <div className="lcard__body">
              <blockquote className="lcard__line">
                <span className="lcard__tc">{timecode(c.t)}</span>
                “{c.quote}”
              </blockquote>
              <div className="lcard__meta" style={{ opacity: 0 }}>
                <p className="lcard__chips">
                  <span className={`chip chip--${c.severity}`}><i />{c.severityLabel}</span>
                  <span className="chip chip--section">{c.section}</span>
                </p>
                <h3>{c.title}</h3>
                <p className="lcard__means"><span>What this means for the buyer</span>{c.means}</p>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* two-value window ending at 1: it must be gone before the exit slide, only the last act may hold */}
      <p className="lift__you" data-sc-cue="0.86 1 0.1 0.14">That was you talking.</p>
    </div>
  );
}
