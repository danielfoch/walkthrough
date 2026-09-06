/* ============================================================================
   scrollcraft: a scroll-driven interaction runtime (TypeScript port)
   ----------------------------------------------------------------------------
   A faithful port of Nate Herk's engine/scrollcraft.js (vanilla IIFE) as an ES
   module with a lifecycle.

   IDENTICAL to the original: every device, constant, class name, attribute,
   inline-style write and console warning. The authored contract is the one in
   the original engine header and references/devices.md:

     data-sc-act="scrub|pin|pan|flow"  data-sc-span  data-sc-dwell
     data-sc-drift  data-sc-clip-map="travel"  data-sc-stage
     video[data-sc-scrub] + data-sc-src / data-sc-src-mobile / data-sc-lerp
     canvas[data-sc-sequence="tpl:count:start"]
     data-sc-pan  data-sc-parallax  data-sc-cue="from to rampIn rampOut"
     data-sc-rise  data-sc-kinetic="lines|words|chars"
     data-sc-reveal + data-sc-reveal-at  data-sc-count + -at + -ms
     data-sc-in + data-sc-stagger  data-sc-tilt  data-sc-magnet
     data-sc-spotlight (--sc-mx/--sc-my)  data-sc-progress
     data-sc-mode="worldflight" + data-sc-world/segment/w/linger/waypoint/
       copy/window/spacer/seam, --sc-seg/--sc-segp, the sc:waypoint event
     --sc-p on every act; sc-ready, sc-has-clip, sc-in, sc-is-split classes.

   NEW here:
     * mount() returns an instance with destroy(). destroy() removes every
       window listener the instance added, cancels both rAF loops (and any
       in-flight frame), disconnects its IntersectionObservers, revokes the
       blob URLs it created and releases the video elements, restores every
       inline style, attribute, class and text node it touched, and removes
       itself from ScrollCraft.instances. A page can mount on entry and unmount
       on navigation without leaking or driving stale DOM.
     * Nothing touches window or document at module scope, so the module
       imports cleanly on the server. Media queries are read inside mount().
     * window.ScrollCraft = { mount, reduce, instances } is published on the
       first mount (or by install()), so the verification harness (shoot.mjs)
       reads the live playhead records exactly as it does with the original.

   NOT here: data-sc-smooth. It is referenced nowhere in the original engine,
   stylesheet or references, so there is no contract to port.
   ========================================================================== */

export interface MountOptions {
  /** Playhead lerp for the page, clamped to 0.02..1. data-sc-lerp on the mount
   *  root or <html> wins over it; a per-clip data-sc-lerp wins over both. */
  lerp?: number;
}

export interface ClipRecord {
  el: HTMLVideoElement;
  host: Element;
  ready: boolean;
  loading: boolean;
  painted: boolean;
  cur: number;
  target: number;
  live: boolean;
  stuckAt: number;
  lerp: number;
  primed: boolean;
  priming: boolean;
  /** @internal lifecycle bookkeeping */
  blobUrl: string | null;
  /** @internal */
  onMeta: (() => void) | null;
  /** @internal */
  onSeeked: (() => void) | null;
  /** @internal */
  mutedProp: boolean;
  /** @internal */
  playsInlineProp: boolean;
}

export interface Cue {
  el: HTMLElement;
  from: number;
  to: number | null;
  rIn: number;
  rOut: number;
  rise: number;
  kinetic: string | null;
  units: HTMLElement[] | null;
  state: number;
}

export interface ParallaxLayer {
  el: HTMLElement;
  rate: number;
}

export interface RevealRecord {
  el: HTMLElement;
  dir: string;
  from: number;
  to: number;
}

export interface CounterRecord {
  el: HTMLElement;
  a: number;
  b: number;
  tpl: string;
  from: number;
  to: number;
  last: string | null;
}

export interface SequenceRecord {
  el: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  tpl: string;
  count: number;
  start: number;
  frames: HTMLImageElement[];
  loaded: number;
  drawn: number;
}

export interface Act {
  el: HTMLElement;
  device: string;
  pinned: boolean;
  span: number;
  dwell: number;
  clipTravel: boolean;
  /** cue progress 0..1 (dwell-remapped) */
  p: number;
  /** raw progress 0..1 */
  raw: number;
  /** clip progress: full-life mapping unless data-sc-clip-map="travel" */
  vp: number;
  top: number;
  height: number;
  live: boolean;
  parked?: boolean;
  stage?: HTMLElement | null;
  stageChecked?: boolean;
  cues: Cue[];
  parallax: ParallaxLayer[];
  reveals: RevealRecord[];
  counts: CounterRecord[];
  video: ClipRecord | null;
  seq: SequenceRecord | null;
  rail: HTMLElement | null;
  railExtra?: number;
}

export interface Segment {
  el: HTMLElement;
  w: number;
  linger: number;
  label: string;
  poster: HTMLElement | null;
  c0: number;
  c1: number;
  local: number;
  op: number;
  z: number;
  clip: ClipRecord | null;
}

export interface CopyWindow {
  el: HTMLElement;
  from: number;
  to: number;
  rIn: number;
  rOut: number;
  state: number;
}

export interface World {
  el: HTMLElement;
  stage: HTMLElement | null;
  copyLayer: HTMLElement | null;
  spacer: HTMLElement | null;
  seam: number;
  segs: Segment[];
  copies: CopyWindow[];
  total: number;
  top: number;
  index: number;
  checked: boolean;
}

export interface WaypointDetail {
  index: number;
  count: number;
  label: string;
  el: HTMLElement;
  progress: number;
}

export interface ScrollCraftInstance {
  layout(): void;
  read(): void;
  acts: Act[];
  worlds: World[];
  clips: ClipRecord[];
  lerp: number;
  destroy(): void;
}

export interface ScrollCraftGlobal {
  mount: typeof mount;
  /** Evaluated lazily: prefers-reduced-motion at the time it is read. */
  readonly reduce: boolean;
  instances: ScrollCraftInstance[];
}

declare global {
  interface Window {
    ScrollCraft?: ScrollCraftGlobal;
  }
}

type RGB = [number, number, number];

interface Drift {
  act: Act;
  rgb: RGB;
}

// ---- maths -----------------------------------------------------------------
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const clamp01 = (x: number): number => clamp(x, 0, 1);
const smooth = (x: number): number => {
  x = clamp01(x);
  return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

// Monotone dwell remap. Settles the camera mid-act (where the copy peaks) and
// moves quicker at the edges. f(0)=0 and f(1)=1 always, so seam frames between
// consecutive clips are untouched and the chain stays invisible.
function dwell(x: number, L: number): number {
  if (!L) return x;
  L = clamp01(L);
  const c = x - 0.5;
  return (1 - L) * x + L * (4 * c * c * c + 0.5);
}

// Same curve, capped harder, and used per worldflight segment. Above ~0.6 the
// derivative at the midpoint gets low enough that the camera visibly stops
// dead mid-leg, which reads as a stall rather than a hold.
function lingerEase(x: number, L: number): number {
  if (!L) return x;
  L = clamp(L, 0, 0.6);
  const c = x - 0.5;
  return (1 - L) * x + L * (4 * c * c * c + 0.5);
}

// The lerp is a mechanism, not a taste knob. Never read as 0: a 0 lerp is a
// playhead that never moves.
function lerpRate(el: Element | null): number {
  const v = parseFloat(String(el && el.getAttribute && el.getAttribute('data-sc-lerp')));
  return isNaN(v) || v <= 0 ? 0 : clamp(v, 0.02, 1);
}

// ---- colour ----------------------------------------------------------------
function parseColor(str: string | null): RGB | null {
  str = (str || '').trim();
  let m = str.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  m = str.match(/rgba?\(([^)]+)\)/i);
  if (m) {
    const p = m[1].split(/[,\s/]+/).filter(Boolean).map(parseFloat);
    return [p[0], p[1], p[2]];
  }
  return null;
}
function mixColor(a: RGB, b: RGB, t: number): string {
  return 'rgb(' + Math.round(lerp(a[0], b[0], t)) + ',' +
                  Math.round(lerp(a[1], b[1], t)) + ',' +
                  Math.round(lerp(a[2], b[2], t)) + ')';
}

// ---- text splitting --------------------------------------------------------
// Wraps each unit in a masked span so the reveal can slide from behind a clean
// edge instead of just fading. Lines are measured after layout, so this must
// run once fonts are ready or the line boxes are wrong.
//
// The original keeps the split on an `el.__scSplit` expando; here it lives in
// module-level WeakMaps so destroy() can put the original text back. Neither
// map is touched at import time.
const splitCache = new WeakMap<Element, HTMLElement[]>();
const splitOriginal = new WeakMap<Element, string>();

function splitText(el: HTMLElement, mode: string): HTMLElement[] {
  const cached = splitCache.get(el);
  if (cached) return cached;
  const text = el.textContent || '';
  if (!splitOriginal.has(el)) splitOriginal.set(el, text);
  const units: HTMLElement[] = [];

  if (mode === 'chars' || mode === 'words') {
    const parts = mode === 'chars' ? Array.from(text) : text.split(/(\s+)/);
    el.textContent = '';
    parts.forEach((t) => {
      if (/^\s+$/.test(t)) { el.appendChild(document.createTextNode(t)); return; }
      const mask = document.createElement('span');
      mask.className = 'sc-split';
      const inner = document.createElement('span');
      inner.className = 'sc-split__i';
      inner.textContent = t;
      mask.appendChild(inner);
      el.appendChild(mask);
      units.push(inner);
    });
  } else {
    // lines: wrap every word, measure offsetTop, regroup words into line spans
    const words = text.split(/\s+/).filter(Boolean);
    el.textContent = '';
    const probes = words.map((w, i) => {
      const s = document.createElement('span');
      s.textContent = w;
      el.appendChild(s);
      if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
      return s;
    });
    const lines: string[][] = [];
    let cur: string[] | null = null;
    let lastTop: number | null = null;
    probes.forEach((s) => {
      const top = s.offsetTop;
      if (lastTop === null || Math.abs(top - lastTop) > 1) { cur = []; lines.push(cur); lastTop = top; }
      (cur as string[]).push(s.textContent || '');
    });
    el.textContent = '';
    lines.forEach((lineWords, li) => {
      const mask = document.createElement('span');
      mask.className = 'sc-split sc-split--line';
      const inner = document.createElement('span');
      inner.className = 'sc-split__i';
      inner.textContent = lineWords.join(' ');
      mask.appendChild(inner);
      el.appendChild(mask);
      // Whitespace between the line spans. Without it the line boxes abut in
      // the text layer, so selecting and copying the heading yields
      // "even whenbreakfast" and a screen reader hears the same.
      if (li < lines.length - 1) el.appendChild(document.createTextNode(' '));
      units.push(inner);
    });
  }
  splitCache.set(el, units);
  return units;
}

// ---- number formatting -----------------------------------------------------
function formatNum(v: number, template: string): string {
  let decimals = 0;
  const dot = template.indexOf('.');
  if (dot > -1) decimals = template.length - dot - 1;
  let s = v.toFixed(decimals);
  if (/,/.test(template) || Math.abs(v) >= 10000) {
    const bits = s.split('.');
    bits[0] = bits[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    s = bits.join('.');
  }
  return s;
}

// ---- the global registry ---------------------------------------------------
// The instance list is not an API for the page. It is how the verification
// harness reads the real playhead records: a screenshot taken mid-lerp is a
// frame the page never actually holds, so the harness has to be able to ask
// whether the playhead has arrived rather than guess with a timeout.
const localInstances: ScrollCraftInstance[] = [];

/** Publish window.ScrollCraft = { mount, reduce, instances } (idempotent). If a
 *  global already exists (the original engine on the same page), adopt its
 *  instance list so the harness sees one list. Returns the global. */
export function install(): ScrollCraftGlobal {
  if (typeof window === 'undefined') {
    // Server: nothing to publish. Hand back an inert shape so callers can be
    // written without a branch.
    return { mount, reduce: false, instances: localInstances };
  }
  const w = window;
  if (!w.ScrollCraft) {
    const g = Object.defineProperty(
      { mount, instances: localInstances },
      'reduce',
      { get: () => matchMedia('(prefers-reduced-motion: reduce)').matches, enumerable: true },
    ) as ScrollCraftGlobal;
    w.ScrollCraft = g;
  } else {
    if (!w.ScrollCraft.instances) w.ScrollCraft.instances = localInstances;
    if (!w.ScrollCraft.mount) w.ScrollCraft.mount = mount;
  }
  return w.ScrollCraft;
}

/** The live instance list (SSR-safe: empty on the server). */
export function getInstances(): ScrollCraftInstance[] {
  return typeof window === 'undefined' ? localInstances : install().instances;
}

// =============================================================================
export function mount(root: Element | Document | string, opts: MountOptions = {}): ScrollCraftInstance {
  const found: Element | Document | null = typeof root === 'string' ? document.querySelector(root) : (root || document);
  if (!found) throw new Error('[scrollcraft] mount(): nothing matches "' + String(root) + '"');
  const R: Element | Document = found;

  // Media queries are read here, not at module scope, so the module is safe to
  // import on the server. Same values the original read once at load.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fineMQ = matchMedia('(hover: hover) and (pointer: fine)');
  const smallMQ = matchMedia('(max-width: 860px)');
  const coarse = matchMedia('(hover: none) and (pointer: coarse)').matches;
  const isMobile = (): boolean => coarse || smallMQ.matches;

  // ---- lifecycle bookkeeping ---------------------------------------------
  // Everything the instance touches is recorded on the way in so destroy() can
  // take it back out without guessing.
  let running = true;
  type Listener = [string, EventListener, AddEventListenerOptions | boolean | undefined];
  const winListeners: Listener[] = [];
  const on = (type: string, fn: EventListener, o?: AddEventListenerOptions | boolean): void => {
    addEventListener(type, fn, o);
    winListeners.push([type, fn, o]);
  };
  const rafs = new Set<number>();
  const raf = (fn: FrameRequestCallback): number => {
    const id = requestAnimationFrame((t) => { rafs.delete(id); if (running) fn(t); });
    rafs.add(id);
    return id;
  };
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number): number => {
    const id = window.setTimeout(() => { timers.delete(id); if (running) fn(); }, ms);
    timers.add(id);
    return id;
  };
  const addedClasses: Array<[Element, string]> = [];
  const addClass = (el: Element, cls: string): void => {
    if (el.classList.contains(cls)) return;
    el.classList.add(cls);
    addedClasses.push([el, cls]);
  };
  // Inline styles the engine will write, remembered once (at collect time, so
  // the per-frame path stays cheap) and restored on destroy.
  const styleOrig = new Map<HTMLElement, Map<string, string>>();
  const remember = (el: HTMLElement, ...props: string[]): void => {
    let m = styleOrig.get(el);
    if (!m) { m = new Map(); styleOrig.set(el, m); }
    for (const p of props) if (!m.has(p)) m.set(p, el.style.getPropertyValue(p));
  };
  const textOrig = new Map<HTMLElement, string>();
  const rememberText = (el: HTMLElement): void => {
    if (!textOrig.has(el)) textOrig.set(el, el.textContent || '');
  };
  const attrOrig = new Map<Element, Map<string, string | null>>();
  const rememberAttr = (el: Element, ...names: string[]): void => {
    let m = attrOrig.get(el);
    if (!m) { m = new Map(); attrOrig.set(el, m); }
    for (const n of names) if (!m.has(n)) m.set(n, el.getAttribute(n));
  };

  const acts: Act[] = [];
  const worlds: World[] = [];
  const drifts: Drift[] = [];
  const playheads: ClipRecord[] = [];
  let vh = innerHeight, vw = innerWidth;
  let y = 0;
  const progressBar = R.querySelector<HTMLElement>('[data-sc-progress]');
  const docEl = document.documentElement;
  if (progressBar) remember(progressBar, 'transform');
  remember(docEl, '--sc-canvas', '--sc-seg', '--sc-segp');

  // One rate for the page, overridable per clip. Read from the mount root, the
  // document element, or the option bag, in that order.
  const LERP = lerpRate(R.nodeType === 1 ? (R as Element) : null) ||
               lerpRate(docEl) ||
               (opts.lerp !== undefined && opts.lerp > 0 ? clamp(opts.lerp, 0.02, 1) : 0) ||
               0.18;

  // Every scrub clip on the page lives here, whatever drives it. tick() walks
  // this one list, so an act clip and a worldflight leg get the same playhead.
  function makeClip(v: HTMLVideoElement, host?: Element): ClipRecord {
    rememberAttr(v, 'src', 'preload', 'muted', 'playsinline');
    const rec: ClipRecord = {
      el: v, host: host || v,
      ready: false, loading: false, painted: false,
      cur: 0, target: 0, live: false, stuckAt: 0,
      lerp: lerpRate(v) || LERP,
      primed: false, priming: false,
      blobUrl: null, onMeta: null, onSeeked: null,
      mutedProp: v.muted, playsInlineProp: v.playsInline,
    };
    v.muted = true; v.playsInline = true; v.preload = 'none';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    playheads.push(rec);
    return rec;
  }

  // ---- collect acts -------------------------------------------------------
  R.querySelectorAll<HTMLElement>('[data-sc-act]').forEach((el) => {
    const device = el.getAttribute('data-sc-act') || 'flow';
    const pinned = device === 'scrub' || device === 'pin' || device === 'pan';
    const act: Act = {
      el,
      device,
      pinned,
      span: parseFloat(String(el.getAttribute('data-sc-span'))) || (pinned ? 1.5 : 0),
      dwell: parseFloat(String(el.getAttribute('data-sc-dwell'))) || 0,
      clipTravel: pinned && el.getAttribute('data-sc-clip-map') === 'travel',
      p: 0, raw: 0, vp: 0, top: 0, height: 0, live: false,
      cues: [], parallax: [], reveals: [], counts: [],
      video: null, seq: null, rail: null,
    };
    remember(el, '--sc-p');

    if (pinned) {
      remember(el, 'height');
      act.stage = el.querySelector<HTMLElement>('[data-sc-stage]') || el.querySelector<HTMLElement>('.sc-stage');
      if (act.stage) addClass(act.stage, 'sc-stage');
      addClass(el, 'sc-act--pinned');
    }

    // scrub video
    const v = el.querySelector<HTMLVideoElement>('video[data-sc-scrub]');
    if (v) act.video = makeClip(v, el);

    // image sequence
    const cv = el.querySelector<HTMLCanvasElement>('canvas[data-sc-sequence]');
    if (cv) {
      const spec = (cv.getAttribute('data-sc-sequence') || '').split(':');
      rememberAttr(cv, 'width', 'height');
      act.seq = {
        el: cv, ctx: cv.getContext('2d', { alpha: false }),
        tpl: spec[0], count: parseInt(spec[1], 10) || 1, start: parseInt(spec[2], 10) || 0,
        frames: [], loaded: 0, drawn: -1,
      };
    }

    // horizontal rail
    act.rail = el.querySelector<HTMLElement>('[data-sc-pan]');
    if (act.rail) {
      act.railExtra = parseFloat(String(act.rail.getAttribute('data-sc-pan'))) || 0;
      remember(act.rail, 'transform');
    }

    // cues
    el.querySelectorAll<HTMLElement>('[data-sc-cue]').forEach((c) => {
      const nums = (c.getAttribute('data-sc-cue') || '').trim().split(/\s+/).map(parseFloat);
      // from [to [rampIn [rampOut]]]
      // rampIn/rampOut are fractions OF THE WINDOW, defaulting to 0.3 each.
      // That leaves a ~40% plateau at full opacity in the middle. Without a
      // plateau a cue is a triangle: it touches opacity 1 for a single
      // instant, so the reader has to stop on exactly the right pixel to see
      // the line at full strength, and every heading reads as slightly faded.
      const cue: Cue = {
        el: c,
        from: isNaN(nums[0]) ? 0 : nums[0],
        to: nums.length > 1 && !isNaN(nums[1]) ? nums[1] : null,
        rIn: nums.length > 2 && !isNaN(nums[2]) ? clamp01(nums[2]) : 0.3,
        rOut: nums.length > 3 && !isNaN(nums[3]) ? clamp01(nums[3]) : 0.3, // original: null -> 0.3 either way
        rise: parseFloat(String(c.getAttribute('data-sc-rise'))),
        kinetic: c.getAttribute('data-sc-kinetic'),
        units: null, state: -1,
      };
      if (isNaN(cue.rise)) cue.rise = 1;
      remember(c, 'opacity', 'transform', 'pointer-events');
      act.cues.push(cue);
    });

    // parallax
    el.querySelectorAll<HTMLElement>('[data-sc-parallax]').forEach((c) => {
      remember(c, 'transform');
      act.parallax.push({ el: c, rate: parseFloat(String(c.getAttribute('data-sc-parallax'))) || 0 });
    });

    // reveals
    el.querySelectorAll<HTMLElement>('[data-sc-reveal]').forEach((c) => {
      const nums = (c.getAttribute('data-sc-reveal-at') || '0 0.5').trim().split(/\s+/).map(parseFloat);
      remember(c, 'clip-path');
      act.reveals.push({ el: c, dir: c.getAttribute('data-sc-reveal') || 'up', from: nums[0] || 0, to: nums[1] || 0.5 });
    });

    // counters
    el.querySelectorAll<HTMLElement>('[data-sc-count]').forEach((c) => {
      const nums = (c.getAttribute('data-sc-count') || '').trim().split(/\s+/);
      const at = (c.getAttribute('data-sc-count-at') || '0.1 0.55').trim().split(/\s+/).map(parseFloat);
      // Strip separators before parsing so the author can write the target
      // exactly as it should render. The template still drives the formatting.
      const num = (s: string | undefined): number => parseFloat(String(s).replace(/,/g, '')) || 0;
      rememberText(c);
      act.counts.push({
        el: c, a: num(nums[0]), b: num(nums[1]),
        tpl: nums[1] || '0', from: at[0], to: at[1], last: null,
      });
    });

    acts.push(act);

    const d = el.getAttribute('data-sc-drift');
    if (d) { const rgb = parseColor(d); if (rgb) drifts.push({ act, rgb }); }
  });

  // ---- collect worldflights ----------------------------------------------
  R.querySelectorAll<HTMLElement>('[data-sc-mode="worldflight"]').forEach((el) => {
    const W: World = {
      el,
      stage: el.querySelector<HTMLElement>('[data-sc-world]') || el.querySelector<HTMLElement>('.sc-world'),
      copyLayer: el.querySelector<HTMLElement>('[data-sc-world-copy]') || el.querySelector<HTMLElement>('.sc-world__copy'),
      spacer: el.querySelector<HTMLElement>('[data-sc-spacer]') || el.querySelector<HTMLElement>('.sc-world__spacer'),
      seam: 0, segs: [], copies: [], total: 0, top: 0, index: -1, checked: false,
    };
    const seam = parseFloat(String(el.getAttribute('data-sc-seam')));
    // A seam wider than the shortest leg would have three clips dissolving at
    // once and no leg ever fully present. Cap it well under that.
    W.seam = isNaN(seam) || seam <= 0 ? 0.12 : clamp(seam, 0.02, 0.4);
    remember(el, '--sc-seg', '--sc-segp');
    if (W.stage) addClass(W.stage, 'sc-world');
    if (W.copyLayer) addClass(W.copyLayer, 'sc-world__copy');
    if (W.spacer) { addClass(W.spacer, 'sc-world__spacer'); remember(W.spacer, 'height'); }

    el.querySelectorAll<HTMLElement>('[data-sc-segment]').forEach((s) => {
      const seg: Segment = {
        el: s,
        w: parseFloat(String(s.getAttribute('data-sc-w'))) || 1.3,
        linger: clamp(parseFloat(String(s.getAttribute('data-sc-linger'))) || 0, 0, 0.6),
        label: s.getAttribute('data-sc-waypoint') || '',
        poster: s.querySelector<HTMLElement>('[data-sc-poster]') || s.querySelector<HTMLElement>('.sc-world__poster') || s.querySelector<HTMLElement>('img'),
        c0: 0, c1: 0, local: 0, op: -1, z: -1, clip: null,
      };
      addClass(s, 'sc-world__seg');
      remember(s, 'opacity', 'visibility', 'z-index');
      if (seg.poster) { addClass(seg.poster, 'sc-world__poster'); remember(seg.poster, 'transform'); }
      const v = s.querySelector<HTMLVideoElement>('video');
      if (v) {
        // Mark it as a scrub clip whether or not the author did. Everything
        // downstream, the stylesheet and the verification harness included,
        // finds scrub media by this attribute.
        rememberAttr(v, 'data-sc-scrub');
        v.setAttribute('data-sc-scrub', '');
        seg.clip = makeClip(v, s);
      }
      W.segs.push(seg);
    });

    let run = 0;
    W.segs.forEach((s) => { s.c0 = run; run += Math.max(s.w, 0.1); s.c1 = run; });
    W.total = Math.max(run, 0.001);

    el.querySelectorAll<HTMLElement>('[data-sc-copy]').forEach((cEl) => {
      const spec = (cEl.getAttribute('data-sc-window') || '').trim();
      const q: CopyWindow = { el: cEl, from: 0, to: 1, rIn: 0.3, rOut: 0.3, state: -1 };
      const first = W.segs[0], last = W.segs[W.segs.length - 1];
      if (spec === 'hero') {
        // Present the instant the reader lands. A hero that fades IN has to
        // fade in from nothing over an empty first screen, which is the one
        // moment on the page where there is nothing else to look at.
        q.from = 0;
        q.to = first ? (0.62 * first.w) / W.total : 0.3;
        q.rIn = 0; q.rOut = 0.65;
      } else if (spec === 'finale') {
        q.from = last ? (last.c0 + 0.4 * last.w) / W.total : 0.7;
        q.to = 1; q.rIn = 0.55; q.rOut = 0;
      } else {
        const n = spec.split(/\s+/).map(parseFloat);
        q.from = isNaN(n[0]) ? 0 : clamp01(n[0]);
        q.to = (n.length > 1 && !isNaN(n[1])) ? clamp01(n[1]) : clamp01(q.from + 0.18);
        if (n.length > 2 && !isNaN(n[2])) q.rIn = clamp01(n[2]);
        if (n.length > 3 && !isNaN(n[3])) q.rOut = clamp01(n[3]);
      }
      if (q.to <= q.from) q.to = clamp01(q.from + 0.05);
      remember(cEl, 'opacity', 'transform', 'pointer-events');
      W.copies.push(q);
    });

    worlds.push(W);
  });

  // ---- flow reveals (fire once) ------------------------------------------
  let io: IntersectionObserver | null = null;
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const el = e.target as HTMLElement;
        addClass(el, 'sc-in');
        const stagger = parseFloat(String(el.getAttribute('data-sc-stagger')));
        if (!isNaN(stagger)) {
          Array.prototype.forEach.call(el.children, (kid: HTMLElement, i: number) => {
            remember(kid, 'transition-delay');
            kid.style.transitionDelay = (i * stagger) + 'ms';
            addClass(kid, 'sc-in');
          });
        }
        observer.unobserve(el);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
    io = observer;
    R.querySelectorAll('[data-sc-in]').forEach((el) => { observer.observe(el); });
  } else {
    R.querySelectorAll('[data-sc-in]').forEach((el) => { addClass(el, 'sc-in'); });
  }

  // ---- entry counters (fire once) ----------------------------------------
  // A [data-sc-count] outside any pinned act is not scrubbed by scroll; it
  // ticks up once when it enters view, over data-sc-count-ms (default 1400).
  // Same formatting rules as the act counter: write the target as it should
  // render. Reduced motion writes the final value and never animates.
  let cio: IntersectionObserver | null = null;
  (function () {
    const ease = (t: number): number => 1 - Math.pow(1 - t, 3);
    const num = (s: string | undefined): number => parseFloat(String(s).replace(/,/g, '')) || 0;
    const spec = (c: Element): string[] => (c.getAttribute('data-sc-count') || '').trim().split(/\s+/);
    const els = Array.prototype.filter.call(R.querySelectorAll('[data-sc-count]'), (c: Element) => {
      return !c.closest('[data-sc-act]');
    }) as HTMLElement[];
    if (!els.length) return;
    function run(c: HTMLElement): void {
      const nums = spec(c);
      const a = num(nums[0]), b = num(nums[1]), tpl = nums[1] || '0';
      const ms = parseFloat(String(c.getAttribute('data-sc-count-ms'))) || 1400;
      if (reduce || ms <= 0) { c.textContent = formatNum(b, tpl); return; }
      let t0: number | null = null, last: string | null = null;
      function frame(now: number): void {
        if (t0 === null) t0 = now;
        const t = Math.min((now - t0) / ms, 1);
        const out = formatNum(a + (b - a) * ease(t), tpl);
        if (out !== last) { c.textContent = out; last = out; }
        if (t < 1) raf(frame);
      }
      raf(frame);
    }
    els.forEach((c) => { rememberText(c); const n = spec(c); c.textContent = formatNum(num(n[0]), n[1] || '0'); });
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          run(e.target as HTMLElement); observer.unobserve(e.target);
        });
      }, { rootMargin: '0px 0px -10% 0px', threshold: 0.5 });
      cio = observer;
      els.forEach((c) => { observer.observe(c); });
    } else {
      els.forEach(run);
    }
  })();

  // ---- layout -------------------------------------------------------------
  function layout(): void {
    if (!running) return;
    vh = innerHeight; vw = innerWidth;
    acts.forEach((a) => {
      if (a.pinned) a.el.style.height = (a.span * 100) + 'vh';
    });
    // The spacer is the whole document flow of a worldflight. Its height is
    // the sum of the leg weights plus one viewport: without that extra screen
    // the track runs out at the moment the last leg reaches p=1, so the last
    // leg's final second is a place the reader can never actually stop.
    // Set in pixels, not vh, because .sc-world is sized in svh on phones and a
    // vh/svh mismatch would put the track and the stage on different rulers.
    worlds.forEach((W) => {
      if (W.spacer) W.spacer.style.height = Math.round((W.total + 1) * vh) + 'px';
    });
    acts.forEach((a) => {
      const r = a.el.getBoundingClientRect();
      a.top = r.top + scrollY;
      a.height = r.height;
    });
    if (acts.length) {
      acts.forEach((a) => {
        if (a.seq && a.seq.el) {
          const box = a.seq.el.getBoundingClientRect();
          const dpr = Math.min(devicePixelRatio || 1, 2);
          a.seq.el.width = Math.round(box.width * dpr);
          a.seq.el.height = Math.round(box.height * dpr);
          a.seq.drawn = -1;
        }
      });
    }
    // A pinned act whose stage is not actually sticky fails silently: the
    // stage just scrolls by, the copy cues correctly against a frame nobody
    // can see, and every automated check passes. Any author rule that sets
    // `position` on the stage causes it. Say so.
    acts.forEach((a) => {
      if (!a.pinned || !a.stage || a.stageChecked) return;
      a.stageChecked = true;
      const pos = getComputedStyle(a.stage).position;
      if (pos !== 'sticky' && pos !== '-webkit-sticky') {
        console.warn('[scrollcraft] act "' + (a.el.id || a.device) + '" will not pin: its stage computes ' +
          'position:' + pos + ', not sticky. Something is overriding .sc-stage.', a.stage);
      }
    });

    worlds.forEach((W) => {
      W.top = W.el.getBoundingClientRect().top + scrollY;
      if (W.checked) return;
      W.checked = true;
      if (!W.stage) {
        console.warn('[scrollcraft] worldflight has no [data-sc-world] stage; nothing will fly.', W.el);
        return;
      }
      if (!W.spacer) {
        console.warn('[scrollcraft] worldflight has no [data-sc-spacer]; the page has no scroll track.', W.el);
      }
      // The same silent failure as an unpinned act, one level worse: a stage
      // that is not fixed scrolls away and takes the whole page with it, while
      // every progress number still reads correctly.
      const wp = getComputedStyle(W.stage).position;
      if (wp !== 'fixed') {
        console.warn('[scrollcraft] worldflight stage computes position:' + wp + ', not fixed. ' +
          'Something is overriding .sc-world, and the flight will scroll off screen.', W.stage);
      }
    });

    read();
  }

  // ---- video --------------------------------------------------------------
  function loadVideo(a: Act): void { loadClip(a.video); }
  function loadClip(V: ClipRecord | null): void {
    // Under reduced motion the clip is never fetched. The poster holds the
    // frame and the copy still cues, so the page reads without the decode.
    if (reduce || !V || V.loading) return;
    let src: string | null = V.el.getAttribute('data-sc-src') ||
              (isMobile() && V.el.getAttribute('data-sc-src-mobile')) ||
              V.el.currentSrc || V.el.src;
    if (isMobile() && V.el.getAttribute('data-sc-src-mobile')) src = V.el.getAttribute('data-sc-src-mobile');
    if (!src) return;
    V.loading = true;
    fetch(src).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); })
      .then((blob) => {
        // Destroyed while the bytes were in flight: never create the URL.
        if (!running) return;
        // Listeners and preload BEFORE src. Assigning src starts the load, so
        // attaching afterwards and then calling load() restarts it and aborts
        // the first request (visible as ERR_ABORTED on the blob URL).
        const onMeta = (): void => {
          if (!running) return;
          V.ready = true;
          // Force one seek even when the target is already 0. The reveal is
          // gated on a 'seeked' event, and the raf loop only seeks when the
          // time actually needs to change, so a clip sitting at the very top
          // of its act would never seek, never fire 'seeked', and never
          // replace its poster until the reader scrolled it off zero.
          try { V.el.currentTime = Math.max(V.target * (V.el.duration || 1), 0.001); } catch (e) { /* noop */ }
          read();
          // Prime the decoder the moment the clip can be primed, without
          // waiting for a gesture. A muted inline play() is allowed with no
          // user activation on every platform except a restricted one (Low
          // Power Mode, data saver), and there the rejection is harmless: the
          // gesture listeners below retry on the next real touch.
          primeClip(V);
        };
        V.onMeta = onMeta;
        V.el.addEventListener('loadedmetadata', onMeta);
        // Reveal only once a real frame has painted. iOS keeps a seeked-but-
        // never-played muted video blank, so hiding the poster on metadata
        // alone flashes an empty stage.
        const reveal = (): void => {
          if (V.painted || !running) return;
          V.painted = true;
          addClass(V.host, 'sc-has-clip');
          addClass(V.el, 'sc-has-clip');
        };
        V.onSeeked = reveal;
        V.el.addEventListener('seeked', reveal, { once: true });
        // Never let visibility depend only on an event that may not arrive.
        // On iOS a clip that has not been played can accept a seek and never
        // fire 'seeked', which leaves the element at opacity 0 for the life of
        // the page. Reveal on a timer as well. A stage that is briefly blank
        // is a smaller fault than one that never shows its clip.
        later(reveal, 2500);
        V.el.preload = 'auto';
        V.el.muted = true;            // as a property, not only an attribute
        V.el.playsInline = true;
        const url = URL.createObjectURL(blob);
        V.blobUrl = url;
        V.el.src = url;
      })
      .catch(() => { V.loading = false; });
  }

  // ---- image sequence -----------------------------------------------------
  function loadSeq(a: Act): void {
    const S = a.seq;
    if (!S || S.frames.length) return;
    for (let i = 0; i < S.count; i++) {
      const img = new Image();
      img.decoding = 'async';
      img.src = S.tpl.replace('{i}', String(S.start + i))
                     .replace('{ii}', String(S.start + i).padStart(2, '0'))
                     .replace('{iii}', String(S.start + i).padStart(3, '0'))
                     .replace('{iiii}', String(S.start + i).padStart(4, '0'));
      img.onload = () => { S.loaded++; if (S.loaded === 1) S.drawn = -1; };
      S.frames[i] = img;
    }
  }
  function drawSeq(a: Act): void {
    const S = a.seq;
    if (!S || !S.frames.length || !S.ctx) return;
    const idx = clamp(Math.round(a.p * (S.count - 1)), 0, S.count - 1);
    if (idx === S.drawn) return;
    const img = S.frames[idx];
    if (!img || !img.complete || !img.naturalWidth) return;
    const cw = S.el.width, ch = S.el.height;
    // cover fit
    const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
    const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
    S.ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
    S.drawn = idx;
  }

  // ---- worldflight --------------------------------------------------------
  // t is the position along the flight, measured in viewport-heights of
  // scroll, so every number here is in the same unit the author wrote the
  // weights in. There is no per-segment geometry to read: the stage never
  // moves, so nothing needs measuring on scroll.
  function readWorld(W: World): void {
    if (!W.segs.length) return;
    const S = W.seam;
    const t = clamp((y - W.top) / Math.max(vh, 1), 0, W.total);
    const pr = t / W.total;
    let i: number, s: Segment;

    // The current leg is the last one whose crossfade has begun.
    let k = 0;
    for (i = 0; i < W.segs.length; i++) if (t >= W.segs[i].c0 - S / 2) k = i;

    for (i = 0; i < W.segs.length; i++) {
      s = W.segs[i];
      const local = clamp01((t - s.c0) / Math.max(s.w, 0.001));
      s.local = local;

      // Fetch a leg only while it is within reach. Loading the whole flight up
      // front is tens of megabytes before the first frame paints; loading it
      // on arrival means arriving at a poster.
      if (s.clip && t > s.c0 - 1.6 && t < s.c1 + 1.6) loadClip(s.clip);

      // Opacity. The incoming leg fades UP over the outgoing one, which holds
      // at full strength underneath until it is completely covered. Fading
      // both halves of a crossfade is what puts the page ground through the
      // middle of the seam and reads as a flash.
      let op: number;
      if (i > k) op = 0;
      else if (i === k) op = i === 0 ? 1 : smooth((t - (s.c0 - S / 2)) / S);
      else op = t < s.c1 + S / 2 ? 1 : 0;

      const z = i === k ? 120 : Math.round(100 + op * 10);
      if (op !== s.op) {
        s.el.style.opacity = op.toFixed(3);
        // A leg at zero must stop compositing entirely. Six full-bleed video
        // layers all painting at opacity 0 costs the same as painting them.
        s.el.style.visibility = op > 0.002 ? 'visible' : 'hidden';
        s.op = op;
      }
      if (z !== s.z) { s.el.style.zIndex = String(z); s.z = z; }

      if (s.clip) {
        s.clip.live = op > 0.002;
        s.clip.target = lingerEase(local, s.linger);
      }
      // Until a real frame has painted, the poster carries the move. A still
      // that sits perfectly still while the page scrolls announces itself as a
      // placeholder; a slow push in reads as the camera already flying.
      if (s.poster && !reduce && !(s.clip && s.clip.painted) && op > 0.002) {
        s.poster.style.transform = 'scale(' + (1.03 + local * 0.14).toFixed(4) + ')';
      }
    }

    for (let c = 0; c < W.copies.length; c++) {
      const q = W.copies[c];
      const win = Math.max(q.to - q.from, 0.001);
      const inEnd = q.from + win * q.rIn;
      const outStart = q.to - win * q.rOut;
      let vis: number;
      // A hero declares rIn 0, so inEnd sits exactly on `from` and the ramp
      // branch is skipped: the block is simply present from the first pixel.
      if (pr < q.from) vis = 0;
      else if (pr < inEnd) vis = smooth((pr - q.from) / Math.max(inEnd - q.from, 0.001));
      else if (pr <= outStart) vis = 1;
      else vis = smooth(1 - (pr - outStart) / Math.max(q.to - outStart, 0.001));
      vis = clamp01(vis);

      // The ONLY transform on the copy side, and it is capped at 4vh across
      // the whole window. Anything larger stops reading as a parallax layer
      // over a moving world and starts reading as a second page scrolling at a
      // different speed, which is the exact cheapness this mode replaces.
      const wp = clamp01((pr - q.from) / win);
      q.el.style.opacity = vis.toFixed(3);
      q.el.style.transform = reduce ? 'none'
        : 'translate3d(0,' + ((0.5 - wp) * 4).toFixed(2) + 'vh,0)';
      const onNow = vis > 0.5;
      if (onNow !== (q.state === 1)) { q.state = onNow ? 1 : 0; q.el.style.pointerEvents = onNow ? 'auto' : 'none'; }
    }

    // Publish the route, draw none of it. A gauge, a map, a leg counter and a
    // set of chapter dots are all the same two numbers, and a runtime that
    // ships one of them ships it to every page that uses this mode.
    const cur = W.segs[k];
    W.el.style.setProperty('--sc-seg', String(k));
    W.el.style.setProperty('--sc-segp', cur.local.toFixed(4));
    docEl.style.setProperty('--sc-seg', String(k));
    docEl.style.setProperty('--sc-segp', cur.local.toFixed(4));
    if (k !== W.index) {
      W.index = k;
      try {
        const detail: WaypointDetail = { index: k, count: W.segs.length, label: cur.label, el: cur.el, progress: pr };
        W.el.dispatchEvent(new CustomEvent<WaypointDetail>('sc:waypoint', { bubbles: true, detail }));
      } catch (e) { /* noop */ }
    }
  }

  // ---- per-frame scroll read ---------------------------------------------
  function read(): void {
    if (!running) return;
    y = scrollY || pageYOffset;
    let driftA: Drift | null = null, driftB: Drift | null = null, driftT = 0;
    const maxY = Math.max((document.documentElement.scrollHeight || 0) - vh, 1);

    for (let i = 0; i < acts.length; i++) {
      const a = acts[i];
      let raw: number;
      if (a.pinned) {
        const travel = Math.max(a.height - vh, 1);
        raw = clamp01((y - a.top) / travel);
      } else {
        raw = clamp01((y + vh - a.top) / (a.height + vh));
      }
      a.raw = raw;
      a.p = a.dwell ? dwell(raw, a.dwell) : raw;

      // Clip time is NOT cue time. Cues belong to the pin, so they keep using
      // `p`. The clip belongs to the stage, and the stage is on screen for one
      // viewport before the pin starts and one after it ends. Driving the clip
      // from `p` therefore parks it on frame one for the whole entry slide and
      // on its last frame for the whole exit slide, which is a still
      // photograph moving up the screen under the reader's hand.
      //
      // So map the clip across the stage's entire visible life instead. Both
      // ends are clamped to scroll that actually exists: an act at the top of
      // the document has no entry slide and must still start on frame one, and
      // an act near the bottom must still reach its last frame while the page
      // can still scroll.
      a.vp = a.p;
      if (a.pinned && !a.clipTravel) {
        const startY = a.top - Math.min(vh, a.top);
        const endY = Math.min(a.top + a.height, maxY);
        const vraw = clamp01((y - startY) / Math.max(endY - startY, 1));
        a.vp = a.dwell ? dwell(vraw, a.dwell) : vraw;
      }
      a.live = (y > a.top - vh * 1.25) && (y < a.top + a.height + vh * 1.25);
      a.el.style.setProperty('--sc-p', a.p.toFixed(4));

      // Fetch earlier than we drive. A 1080p clip is megabytes, and a reader
      // who scrolls briskly will otherwise arrive at a stage that is still
      // downloading and see a poster where the camera move should be.
      const warm = (y > a.top - vh * 3) && (y < a.top + a.height + vh * 1.5);
      if (warm) {
        if (a.video) loadVideo(a);
        if (a.seq) loadSeq(a);
      }
      if (a.live && a.seq) drawSeq(a);
      if (a.video) { a.video.live = a.live; if (a.video.ready) a.video.target = a.vp; }

      // horizontal rail
      if (a.rail) {
        const over = a.rail.scrollWidth - vw;
        if (over > 0) {
          const extra = over * (a.railExtra || 0);
          a.rail.style.transform = 'translate3d(' + (-(over + extra) * a.p).toFixed(2) + 'px,0,0)';
        }
      }

      if (!a.live) {
        // An act that scrolls out of range must release its cues rather than
        // freezing them at whatever they last were. A "hold" cue left at
        // opacity 1 keeps its element hit-testable and paintable long after
        // its act is gone, which shows up as a stray headline over a later
        // section. Zero once, then leave it alone.
        if (a.parked !== true) {
          for (let z = 0; z < a.cues.length; z++) {
            const pq = a.cues[z];
            pq.el.style.opacity = '0';
            pq.el.style.pointerEvents = 'none';
            pq.state = 0;
            if (pq.units) for (let zu = 0; zu < pq.units.length; zu++) pq.units[zu].style.opacity = '0';
          }
          a.parked = true;
        }
        continue;
      }
      a.parked = false;

      // cues
      for (let c = 0; c < a.cues.length; c++) {
        const q = a.cues[c];
        let vis: number;
        if (q.to === null) {
          vis = smooth((a.p - q.from) / 0.18);
        } else {
          const win = Math.max(q.to - q.from, 0.001);
          const inEnd = q.from + win * q.rIn;        // full opacity from here
          const outStart = q.to - win * q.rOut;      // starts leaving here
          if (a.p < inEnd) vis = smooth((a.p - q.from) / Math.max(inEnd - q.from, 0.001));
          else if (a.p <= outStart) vis = 1;       // the plateau
          else vis = smooth(1 - (a.p - outStart) / Math.max(q.to - outStart, 0.001));
        }
        vis = clamp01(vis);

        if (q.kinetic) {
          if (!q.units) { q.units = splitText(q.el, q.kinetic); addClass(q.el, 'sc-is-split'); }
          const n = q.units.length;
          // Stagger across the reveal window. 0.62 spread leaves the tail of
          // the window for the last unit to finish, so the line lands together
          // rather than trickling.
          for (let u = 0; u < n; u++) {
            const uStart = (u / Math.max(n, 1)) * 0.62;
            let uv = clamp01((vis - uStart) / (1 - 0.62 + 0.001));
            uv = smooth(uv);
            q.units[u].style.opacity = uv.toFixed(3);
            q.units[u].style.transform = reduce ? 'none'
              : 'translate3d(0,' + ((1 - uv) * 100).toFixed(2) + '%,0)';
          }
          q.el.style.opacity = '1';
        } else {
          q.el.style.opacity = vis.toFixed(3);
          q.el.style.transform = reduce ? 'none'
            : 'translate3d(0,' + ((1 - vis) * 2.4 * q.rise).toFixed(2) + 'vh,0)';
        }
        const onNow = vis > 0.5;
        if (onNow !== (q.state === 1)) { q.state = onNow ? 1 : 0; q.el.style.pointerEvents = onNow ? 'auto' : 'none'; }
      }

      // parallax
      if (!reduce) {
        for (let pz = 0; pz < a.parallax.length; pz++) {
          const pp = a.parallax[pz];
          pp.el.style.transform = 'translate3d(0,' + (pp.rate * (a.p - 0.5) * 100).toFixed(2) + 'px,0)';
        }
      }

      // reveals
      for (let rv = 0; rv < a.reveals.length; rv++) {
        const Rv = a.reveals[rv];
        const t = smooth((a.p - Rv.from) / Math.max(Rv.to - Rv.from, 0.001));
        const pct = ((1 - t) * 100).toFixed(2);
        Rv.el.style.clipPath =
          Rv.dir === 'down' ? 'inset(' + pct + '% 0 0 0)' :
          Rv.dir === 'left' ? 'inset(0 ' + pct + '% 0 0)' :
          Rv.dir === 'right' ? 'inset(0 0 0 ' + pct + '%)' :
          Rv.dir === 'iris' ? 'circle(' + (t * 78).toFixed(2) + '% at 50% 50%)' :
                              'inset(0 0 ' + pct + '% 0)';
      }

      // counters
      for (let ct = 0; ct < a.counts.length; ct++) {
        const K = a.counts[ct];
        const kt = smooth((a.p - K.from) / Math.max(K.to - K.from, 0.001));
        const val = lerp(K.a, K.b, kt);
        const out = formatNum(val, K.tpl);
        if (out !== K.last) { K.el.textContent = out; K.last = out; }
      }
    }

    for (let w = 0; w < worlds.length; w++) readWorld(worlds[w]);

    // background drift
    for (let d = 0; d < drifts.length; d++) {
      const D = drifts[d];
      if (D.act.raw > 0 && D.act.raw < 1) {
        driftA = D; driftT = smooth(D.act.raw / 0.35);
        driftB = drifts[d - 1] || D;
        break;
      }
      if (D.act.raw >= 1) { driftA = D; driftB = D; driftT = 1; }
    }
    if (driftA && driftB) {
      docEl.style.setProperty('--sc-canvas', mixColor(driftB.rgb, driftA.rgb, driftT));
    }

    if (progressBar) {
      const max = Math.max(document.body.scrollHeight - vh, 1);
      progressBar.style.transform = 'scaleX(' + clamp01(y / max).toFixed(4) + ')';
    }
  }

  // ---- video seek loop ----------------------------------------------------
  // Split from read() on purpose: seeking is asynchronous and rate-limited by
  // the decoder, while read() must stay cheap enough to run on every scroll
  // event. The lerp here is also what turns a jittery wheel into a glide.
  function tick(): void {
    // Deadband. A phone decoder cannot service a seek every frame, so asking
    // for one costs more than it shows; 20ms of clip is under a frame of
    // footage anyway.
    const eps = isMobile() ? 0.02 : 0.008;
    for (let i = 0; i < playheads.length; i++) {
      const V = playheads[i];
      if (!V.ready) continue;
      // Never queue a seek while the decoder is still resolving the last one.
      // On a phone a fast flick otherwise piles seeks up and freezes the clip.
      // But a seek that never completes would freeze the clip for the life of
      // the page through this very guard, so a seek stuck past 700ms is
      // re-issued rather than waited on forever.
      if (V.el.seeking) {
        const nw = performance.now();
        if (!V.stuckAt) V.stuckAt = nw;
        else if (nw - V.stuckAt > 700) {
          V.stuckAt = nw;
          try { V.el.currentTime = V.el.currentTime + 0.001; } catch (e) { /* noop */ }
        }
        continue;
      }
      V.stuckAt = 0;
      // An offscreen clip that has already arrived stops costing anything.
      if (!V.live && Math.abs(V.cur - V.target) < 0.002) continue;
      V.cur += (V.target - V.cur) * (reduce ? 1 : V.lerp);
      const dur = V.el.duration || 1;
      const t = clamp(V.cur, 0, 0.999) * dur;
      if (Math.abs(V.el.currentTime - t) > eps) { try { V.el.currentTime = t; } catch (e) { /* noop */ } }
    }
    raf(tick);
  }

  // iOS will not paint a muted video that has never been handed a user
  // gesture, so a clip can be loaded, seeked and still show nothing. Keep
  // listening, prime each clip once it actually has a source, and stop only
  // when they are all done. And force a seek afterwards, because a primed
  // decoder still shows the stale frame until something asks it for a
  // different time, and the deadband in tick() will not ask if the playhead is
  // already where it should be.
  let primedCount = 0;
  function primeClip(V: ClipRecord): void {
    // priming guards the retry: play() is a promise, and calling it again
    // while the last one is unsettled produces "interrupted by pause" and can
    // leave the element playing.
    if (V.primed || V.priming || !V.el.src) return;
    V.priming = true;
    const done = (): void => {
      V.priming = false;
      if (!V.primed) { V.primed = true; primedCount++; }
      try { V.el.pause(); } catch (e) { /* noop */ }
      if (!running) return;
      // repaint: nudge past the deadband so the next tick writes for real
      try {
        const dur = V.el.duration || 1;
        V.cur = clamp(V.cur, 0, 0.999);
        V.el.currentTime = clamp(V.cur * dur + 0.05, 0, dur * 0.999);
      } catch (e) { /* noop */ }
    };
    const fail = (): void => { V.priming = false; };
    // A play() promise is allowed to stay pending forever (iOS does this to a
    // video it has decided not to start). If that happened here, `priming`
    // would jam and no gesture could ever retry, so the flag is released on a
    // timer as well. A late resolution after the release still lands in
    // done(), which is idempotent.
    later(() => { if (V.priming) fail(); }, 2000);
    let pr: Promise<void> | undefined;
    try { pr = V.el.play(); } catch (e) { fail(); return; }
    if (pr && pr.then) pr.then(done, fail);
    else done();
  }
  function prime(): void {
    for (let i = 0; i < playheads.length; i++) primeClip(playheads[i]);
    if (playheads.length && primedCount >= playheads.length) {
      removeEventListener('touchstart', prime);
      removeEventListener('touchend', prime);
      removeEventListener('pointerdown', prime);
      removeEventListener('click', prime);
      removeEventListener('scroll', prime);
    }
  }
  // touchend and click are here because the HTML spec's list of activation-
  // triggering events includes touchend but NOT touchstart. A restricted
  // device (Low Power Mode) that rejects the touchstart prime for lacking
  // activation gets a second, valid chance the moment the finger lifts.
  on('touchstart', prime, { passive: true });
  on('touchend', prime, { passive: true });
  on('pointerdown', prime, { passive: true });
  on('click', prime, { passive: true });
  on('scroll', prime, { passive: true });

  // ---- pointer devices ----------------------------------------------------
  interface Tilt { el: HTMLElement; max: number; x: number; y: number; tx: number; ty: number }
  interface Magnet { el: HTMLElement; k: number; x: number; y: number; tx: number; ty: number }
  const tilts: Tilt[] = [], magnets: Magnet[] = [], spots: HTMLElement[] = [];
  function initPointer(): void {
    if (reduce || !fineMQ.matches) return;
    R.querySelectorAll<HTMLElement>('[data-sc-tilt]').forEach((el) => {
      remember(el, 'transform');
      tilts.push({ el, max: parseFloat(String(el.getAttribute('data-sc-tilt'))) || 6, x: 0, ty: 0, tx: 0, y: 0 });
    });
    R.querySelectorAll<HTMLElement>('[data-sc-magnet]').forEach((el) => {
      remember(el, 'transform');
      magnets.push({ el, k: parseFloat(String(el.getAttribute('data-sc-magnet'))) || 0.3, x: 0, y: 0, tx: 0, ty: 0 });
    });
    R.querySelectorAll<HTMLElement>('[data-sc-spotlight]').forEach((el) => {
      remember(el, '--sc-mx', '--sc-my');
      spots.push(el);
    });
    if (!tilts.length && !magnets.length && !spots.length) return;

    on('pointermove', ((e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      for (let i = 0; i < tilts.length; i++) {
        const T = tilts[i], r = T.el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) { T.tx = 0; T.ty = 0; continue; }
        const nx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        const ny = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        const inside = Math.abs(nx) < 1.6 && Math.abs(ny) < 1.6;
        T.tx = inside ? clamp(ny, -1, 1) * -T.max : 0;
        T.ty = inside ? clamp(nx, -1, 1) * T.max : 0;
      }
      for (let m = 0; m < magnets.length; m++) {
        const M = magnets[m], mr = M.el.getBoundingClientRect();
        const dx = e.clientX - (mr.left + mr.width / 2);
        const dy = e.clientY - (mr.top + mr.height / 2);
        const near = Math.abs(dx) < mr.width && Math.abs(dy) < mr.height * 2.5;
        M.tx = near ? dx * M.k : 0;
        M.ty = near ? dy * M.k : 0;
      }
      for (let s = 0; s < spots.length; s++) {
        const sr = spots[s].getBoundingClientRect();
        spots[s].style.setProperty('--sc-mx', clamp01((e.clientX - sr.left) / sr.width).toFixed(3));
        spots[s].style.setProperty('--sc-my', clamp01((e.clientY - sr.top) / sr.height).toFixed(3));
      }
    }) as EventListener, { passive: true });

    (function pointerTick(): void {
      // Interpolate toward the target rather than tracking the pointer
      // directly. Direct tracking reads as artificial because it carries no
      // momentum; the lerp gives it weight.
      for (let i = 0; i < tilts.length; i++) {
        const T = tilts[i];
        T.x += (T.tx - T.x) * 0.09; T.y += (T.ty - T.y) * 0.09;
        if (Math.abs(T.x) > 0.001 || Math.abs(T.y) > 0.001) {
          T.el.style.transform = 'perspective(1100px) rotateX(' + T.x.toFixed(3) + 'deg) rotateY(' + T.y.toFixed(3) + 'deg)';
        }
      }
      for (let m = 0; m < magnets.length; m++) {
        const M = magnets[m];
        M.x += (M.tx - M.x) * 0.12; M.y += (M.ty - M.y) * 0.12;
        M.el.style.transform = 'translate3d(' + M.x.toFixed(2) + 'px,' + M.y.toFixed(2) + 'px,0)';
      }
      raf(pointerTick);
    })();
  }

  // ---- wiring -------------------------------------------------------------
  let ticking = false;
  on('scroll', () => {
    if (!ticking) { ticking = true; raf(() => { read(); ticking = false; }); }
  }, { passive: true });

  // Keyboard focus on a pinned or panning act. The browser's own
  // scroll-into-view parks the focused element barely on screen, which is
  // exactly the scroll position at which its cue has not opened yet, so focus
  // lands on a control nobody can see and every automated opacity check still
  // passes. Centring the act instead is a position where the cue is lit by
  // definition. behavior:'instant' on purpose: scrollcraft.css sets
  // scroll-behavior:smooth, so the default animates the jump and focus sits
  // off screen for the whole of a multi-screen glide.
  on('focusin', (e: Event) => {
    const el = e.target as Element | null;
    if (!el || !el.closest) return;
    const act = el.closest('[data-sc-act]');
    if (!act || !R.contains(act)) return;
    const cue = el.closest('[data-sc-cue]');
    if (!cue) return;
    if (parseFloat(getComputedStyle(cue).opacity || '1') > 0.85) return;
    el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
  });

  let lastW = innerWidth;
  on('resize', () => {
    // Ignore URL-bar-only height changes on phones. Relaying out on those
    // makes the page jump under the reader's thumb for no reason.
    if (innerWidth === lastW && isMobile()) { vh = innerHeight; return; }
    lastW = innerWidth;
    layout();
  }, { passive: true });

  if (document.fonts && document.fonts.ready) {
    // Line splitting measures line boxes, so it has to wait for the real face.
    document.fonts.ready.then(() => {
      if (!running) return;
      acts.forEach((a) => { a.cues.forEach((q) => { if (q.kinetic && q.units) { splitCache.delete(q.el); q.units = null; } }); });
      layout();
    });
  }

  // ---- teardown -----------------------------------------------------------
  function destroy(): void {
    if (!running) return;
    running = false;

    // listeners, frames, timers, observers
    for (const [type, fn, o] of winListeners) removeEventListener(type, fn, o);
    winListeners.length = 0;
    rafs.forEach((id) => cancelAnimationFrame(id)); rafs.clear();
    timers.forEach((id) => clearTimeout(id)); timers.clear();
    if (io) { io.disconnect(); io = null; }
    if (cio) { cio.disconnect(); cio = null; }

    // clips: stop, unhook, release the blob
    for (const V of playheads) {
      const v = V.el;
      try { v.pause(); } catch (e) { /* noop */ }
      if (V.onMeta) v.removeEventListener('loadedmetadata', V.onMeta);
      if (V.onSeeked) v.removeEventListener('seeked', V.onSeeked);
      V.onMeta = null; V.onSeeked = null;
    }

    // attributes the engine set (video src/preload/muted/playsinline, the
    // data-sc-scrub it stamps on worldflight legs, canvas width/height)
    attrOrig.forEach((m, el) => m.forEach((val, name) => {
      if (val === null) el.removeAttribute(name); else el.setAttribute(name, val);
    }));
    for (const V of playheads) {
      if (V.blobUrl) {
        // src is already back to the author's value (or gone). load() makes
        // the element let go of the blob so the URL can be revoked for real.
        try { V.el.load(); } catch (e) { /* noop */ }
        URL.revokeObjectURL(V.blobUrl);
        V.blobUrl = null;
      }
      V.el.muted = V.mutedProp;
      V.el.playsInline = V.playsInlineProp;
      V.ready = false; V.loading = false; V.painted = false; V.live = false;
    }

    // text: split headings back to their source text, counters to theirs
    acts.forEach((a) => a.cues.forEach((q) => {
      const orig = splitOriginal.get(q.el);
      if (orig !== undefined) { q.el.textContent = orig; splitOriginal.delete(q.el); splitCache.delete(q.el); }
      q.units = null;
    }));
    textOrig.forEach((t, el) => { el.textContent = t; });

    // inline styles and custom properties (--sc-p, --sc-seg/--sc-segp,
    // --sc-canvas, --sc-mx/--sc-my), back to what they were before mount
    styleOrig.forEach((m, el) => m.forEach((val, prop) => {
      if (val) el.style.setProperty(prop, val); else el.style.removeProperty(prop);
    }));

    // classes
    for (const [el, cls] of addedClasses) el.classList.remove(cls);
    addedClasses.length = 0;

    // registry
    const list = install().instances;
    const i = list.indexOf(api);
    if (i > -1) list.splice(i, 1);
    if (!list.length) docEl.classList.remove('sc-ready');
  }

  layout();
  initPointer();
  raf(tick);
  document.documentElement.classList.add('sc-ready');

  const api: ScrollCraftInstance = { layout, read, acts, worlds, clips: playheads, lerp: LERP, destroy };
  install().instances.push(api);
  return api;
}
