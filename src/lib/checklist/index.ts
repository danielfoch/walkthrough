import { roof } from "./sections/roof";
import { grounds, exterior } from "./sections/exterior";
import { structure, roofspace } from "./sections/structure";
import { electrical } from "./sections/electrical";
import { plumbing } from "./sections/plumbing";
import { hvac } from "./sections/hvac";
import { interior, kitchen, bathrooms } from "./sections/interior";
import { garage, fireplace, safety, other } from "./sections/garage-fireplace-safety";
import { ROUTE } from "./route";
import { SECTIONS, type SectionKey } from "@/lib/domain";
import type { ChecklistItem, RouteStop } from "./types";

export type { ChecklistItem, RouteStop } from "./types";
export { ROUTE } from "./route";

/** Every item, in report-section order. */
export const CHECKLIST: ChecklistItem[] = [
  ...roof, ...exterior, ...grounds, ...structure, ...roofspace, ...electrical, ...plumbing,
  ...hvac, ...interior, ...kitchen, ...bathrooms, ...garage, ...fireplace, ...safety, ...other,
];

const byId = new Map(CHECKLIST.map((i) => [i.id, i]));

export function item(id: string): ChecklistItem {
  const found = byId.get(id);
  if (!found) throw new Error(`Unknown checklist item: ${id}`);
  return found;
}

export function itemsForStop(stop: RouteStop): ChecklistItem[] {
  return stop.items.map(item);
}

export function itemsBySection(): { key: SectionKey; label: string; blurb: string; areas: { area: string; items: ChecklistItem[] }[] }[] {
  return SECTIONS.map((s) => {
    const items = CHECKLIST.filter((i) => i.section === s.key);
    const areas: { area: string; items: ChecklistItem[] }[] = [];
    for (const i of items) {
      const last = areas[areas.length - 1];
      if (last && last.area === i.area) last.items.push(i);
      else areas.push({ area: i.area, items: [i] });
    }
    return { key: s.key, label: s.label, blurb: s.blurb, areas };
  }).filter((s) => s.areas.length > 0);
}

/** Sanity: every route reference resolves, every item is reachable from the route. */
export function validateChecklist(): { missing: string[]; unrouted: string[] } {
  const missing: string[] = [];
  const routed = new Set<string>();
  for (const stop of ROUTE) for (const id of stop.items) { routed.add(id); if (!byId.has(id)) missing.push(`${stop.key}:${id}`); }
  const unrouted = CHECKLIST.filter((i) => !routed.has(i.id)).map((i) => i.id);
  return { missing, unrouted };
}

export const CHECKLIST_STATS = {
  items: CHECKLIST.length,
  sections: new Set(CHECKLIST.map((i) => i.section)).size,
  stops: ROUTE.length,
  minutes: ROUTE.reduce((n, s) => n + s.minutes, 0),
};

/** Bump when items or the route change in a way the phone app should refetch. */
export const CHECKLIST_VERSION = 1;
