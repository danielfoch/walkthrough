import data from "../data/checklist.json";

/** Mirrors src/lib/checklist/types.ts on the web. The JSON is exported from there. */
export type Severity = "safety" | "major" | "minor" | "maintenance" | "note";
export type ChecklistItem = {
  id: string;
  section: string;
  area: string;
  title: string;
  check: string;
  say: string;
  defects: string[];
  severity?: Severity;
  tools?: string[];
  conditional?: string;
  caution?: string;
};
export type RouteStop = {
  key: string;
  label: string;
  location: string;
  intro: string;
  openWith: string;
  items: string[];
  minutes: number;
  repeatable?: boolean;
  optional?: boolean;
};
export type Section = { key: string; label: string; blurb: string };

type Bundle = { version: number; sections: Section[]; items: ChecklistItem[]; route: RouteStop[] };

let bundle: Bundle = data as Bundle;
const byId = new Map<string, ChecklistItem>(bundle.items.map((i) => [i.id, i]));

export const ROUTE: RouteStop[] = bundle.route;
export const SECTIONS: Section[] = bundle.sections;
export const CHECKLIST_VERSION = bundle.version;

export function item(id: string): ChecklistItem | undefined {
  return byId.get(id);
}

export function itemsForStop(stop: RouteStop): ChecklistItem[] {
  return stop.items.map(item).filter((i): i is ChecklistItem => !!i);
}

export function stopByKey(key: string): RouteStop | undefined {
  return ROUTE.find((s) => s.key === key);
}

export function sectionLabel(key: string): string {
  return SECTIONS.find((s) => s.key === key)?.label ?? key;
}

/** Replaces the bundled data with a fresher copy from the server (same shape). */
export function replaceBundle(next: Bundle) {
  if (!next || !Array.isArray(next.items) || !Array.isArray(next.route)) return;
  bundle = next;
  byId.clear();
  for (const i of next.items) byId.set(i.id, i);
  ROUTE.splice(0, ROUTE.length, ...next.route);
  SECTIONS.splice(0, SECTIONS.length, ...next.sections);
}
