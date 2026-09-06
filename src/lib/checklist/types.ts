import type { SectionKey } from "@/lib/domain";
import type { Severity } from "@/lib/db/schema";

/**
 * One thing an inspector looks at. Shared by the report (sections), the phone
 * app (the guided route prompts) and the course (lessons and questions), so
 * every part of the product describes an inspection the same way.
 */
export type ChecklistItem = {
  /** Stable id, `${section}-${nn}`. Referenced by the route and the course. */
  id: string;
  section: SectionKey;
  /** Grouping inside the section, e.g. "Roof covering". */
  area: string;
  title: string;
  /** What to actually look at, and how. */
  check: string;
  /**
   * What to say while recording. Written so the transcript carries location,
   * component, condition and how bad, which is what the report needs.
   */
  say: string;
  /** Defects worth naming, in the words an inspector uses. */
  defects: string[];
  /** Typical severity when the defect is present. */
  severity?: Severity;
  tools?: string[];
  /** Applies only to some homes; the app lets the inspector skip it. */
  conditional?: string;
  /** Safety note for the inspector, not the client. */
  caution?: string;
};

/**
 * One stop on the guided route. The route is physical order through a
 * property, not report order: it walks the inspector around the outside, in
 * the front door, through the living space, down to the mechanicals, up to
 * the attic, and out. Items are referenced by id so a stop can pull from
 * several report sections (a garage stop covers garage, electrical and safety).
 */
export type RouteStop = {
  key: string;
  label: string;
  /** Where the inspector should be standing. */
  location: string;
  /** One or two sentences the app shows on arrival. */
  intro: string;
  /** Prompt the app shows when the stop begins recording. */
  openWith: string;
  items: string[];
  /** Rough time budget, minutes, for the on-screen pace indicator. */
  minutes: number;
  /** Repeat this stop per instance (every bathroom, every bedroom). */
  repeatable?: boolean;
  optional?: boolean;
};
