"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { mount, type MountOptions, type ScrollCraftInstance } from "./engine";

/* ----------------------------------------------------------------------------
   A tiny module-level store so bespoke page scripts can read the live engine
   (acts, progress, clips) through useScrollCraft() instead of querying
   computed styles. One instance at a time: the component below publishes on
   mount and clears on cleanup.
   -------------------------------------------------------------------------- */
let current: ScrollCraftInstance | null = null;
const listeners = new Set<() => void>();

function publish(inst: ScrollCraftInstance | null): void {
  current = inst;
  listeners.forEach((l) => l());
}
function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
const getSnapshot = (): ScrollCraftInstance | null => current;
const getServerSnapshot = (): ScrollCraftInstance | null => null;

/** The mounted engine instance, or null before mount / on the server. */
export function useScrollCraft(): ScrollCraftInstance | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Non-hook read for imperative code (event handlers, rAF loops). */
export function getScrollCraft(): ScrollCraftInstance | null {
  return current;
}

export interface ScrollCraftProps extends MountOptions {
  /** CSS selector for the mount root. Defaults to document.body. */
  root?: string;
}

/**
 * Mounts the scrollcraft engine on document.body (or `root`) after the page
 * has committed, and destroys it on cleanup. Keyed on the pathname so every
 * route change tears the old instance down and mounts a fresh one against the
 * new DOM. Renders nothing.
 */
export function ScrollCraft(props: ScrollCraftProps) {
  const pathname = usePathname();
  return <ScrollCraftMount key={pathname} {...props} />;
}

function ScrollCraftMount({ lerp, root }: ScrollCraftProps) {
  useEffect(() => {
    const target = root ? document.querySelector(root) : document.body;
    if (!target) {
      console.warn('[scrollcraft] <ScrollCraft root="' + root + '"> matches nothing; not mounted.');
      return;
    }
    const inst = mount(target, lerp !== undefined ? { lerp } : {});
    publish(inst);

    // Late layout: images and fonts that land after the first measure move
    // every act's top. Re-measure once the window has loaded and again after
    // a short beat, on top of the engine's own resize and fonts.ready passes.
    const relayout = (): void => inst.layout();
    if (document.readyState !== "complete") window.addEventListener("load", relayout);
    const t1 = window.setTimeout(relayout, 400);
    const t2 = window.setTimeout(relayout, 1500);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener("load", relayout);
      inst.destroy();
      if (current === inst) publish(null);
    };
  }, [lerp, root]);
  return null;
}
