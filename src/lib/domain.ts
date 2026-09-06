import type { Severity, CostBand } from "./db/schema";

/**
 * The section list doubles as the report's table of contents and as the
 * enum Claude must choose from, so the two can never drift apart.
 */
export const SECTIONS = [
  { key: "roof", label: "Roof & Chimney", blurb: "Covering, flashing, gutters, penetrations" },
  { key: "exterior", label: "Exterior & Siding", blurb: "Cladding, trim, windows, doors, decks" },
  { key: "grounds", label: "Grounds & Drainage", blurb: "Grading, walkways, retaining walls, vegetation" },
  { key: "structure", label: "Structure & Foundation", blurb: "Framing, foundation, crawlspace, slab" },
  { key: "roofspace", label: "Attic, Insulation & Ventilation", blurb: "Insulation depth, venting, moisture" },
  { key: "electrical", label: "Electrical", blurb: "Service, panel, wiring, outlets, GFCI/AFCI" },
  { key: "plumbing", label: "Plumbing", blurb: "Supply, drains, fixtures, water heater" },
  { key: "hvac", label: "Heating & Cooling", blurb: "Furnace, AC, ductwork, filters" },
  { key: "interior", label: "Interior", blurb: "Walls, ceilings, floors, stairs, doors" },
  { key: "kitchen", label: "Kitchen & Appliances", blurb: "Cabinets, counters, built-in appliances" },
  { key: "bathrooms", label: "Bathrooms & Laundry", blurb: "Fixtures, ventilation, water damage" },
  { key: "garage", label: "Garage & Carport", blurb: "Door, opener, fire separation, slab" },
  { key: "fireplace", label: "Fireplaces & Chimneys", blurb: "Firebox, damper, flue, hearth clearances" },
  { key: "safety", label: "Fire & Life Safety", blurb: "Smoke/CO alarms, egress, railings" },
  { key: "other", label: "Other Observations", blurb: "Anything outside the sections above" },
] as const;

export type SectionKey = (typeof SECTIONS)[number]["key"];
export const SECTION_KEYS = SECTIONS.map((s) => s.key) as SectionKey[];

export function sectionMeta(key: string) {
  return SECTIONS.find((s) => s.key === key) ?? SECTIONS[SECTIONS.length - 1];
}

/**
 * Severity carries both the inspector's meaning and the visual treatment.
 * `rank` sorts findings so the things that can hurt someone float to the top.
 */
export const SEVERITY_META: Record<
  Severity,
  { label: string; short: string; rank: number; blurb: string; tone: string }
> = {
  safety: {
    label: "Safety hazard",
    short: "Safety",
    rank: 0,
    blurb: "Could cause injury. Address before move-in.",
    tone: "danger",
  },
  major: {
    label: "Major defect",
    short: "Major",
    rank: 1,
    blurb: "Significant cost or damage risk if left alone.",
    tone: "warn",
  },
  minor: {
    label: "Minor defect",
    short: "Minor",
    rank: 2,
    blurb: "Worth fixing, but not urgent or expensive.",
    tone: "caution",
  },
  maintenance: {
    label: "Maintenance",
    short: "Upkeep",
    rank: 3,
    blurb: "Routine homeowner upkeep, not a defect.",
    tone: "info",
  },
  note: {
    label: "Observation",
    short: "Note",
    rank: 4,
    blurb: "Context worth knowing. No action needed.",
    tone: "neutral",
  },
};

export const COST_BAND_LABEL: Record<CostBand, string> = {
  under_500: "Under $500",
  "500_2500": "$500 – $2,500",
  "2500_10000": "$2,500 – $10,000",
  over_10000: "$10,000+",
  unknown: "Cost varies",
};

export function severityRank(s: Severity) {
  return SEVERITY_META[s]?.rank ?? 99;
}

/** mm:ss, or h:mm:ss past an hour. */
export function formatTimecode(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return "";
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export function formatAddress(r: {
  propertyAddress: string;
  propertyCity: string | null;
  propertyRegion: string | null;
  propertyPostal: string | null;
}) {
  return [r.propertyAddress, r.propertyCity, [r.propertyRegion, r.propertyPostal].filter(Boolean).join(" ")]
    .filter(Boolean)
    .join(", ");
}

/** Human-readable progress copy for the pipeline states. */
export const STATUS_COPY: Record<string, { label: string; detail: string; pct: number }> = {
  draft: { label: "Draft", detail: "Add a walkthrough video to get started.", pct: 0 },
  uploaded: { label: "Ready to generate", detail: "Video uploaded. Pay to generate the report.", pct: 10 },
  awaiting_payment: { label: "Awaiting payment", detail: "Finish checkout to start processing.", pct: 15 },
  queued: { label: "Queued", detail: "Paid. Your report is next in line.", pct: 25 },
  transcribing: { label: "Transcribing", detail: "Listening to your narration and timing every word.", pct: 45 },
  analyzing: { label: "Finding the highlights", detail: "Turning your narration into structured findings.", pct: 65 },
  capturing: { label: "Capturing photos", detail: "Pulling and enhancing a frame for each finding.", pct: 85 },
  review: { label: "Ready for review", detail: "Read through the findings, fix anything the AI got wrong, then publish.", pct: 95 },
  ready: { label: "Published", detail: "Your client can open the report. Edits you make still show up live.", pct: 100 },
  failed: { label: "Failed", detail: "Something went wrong. You have not been charged twice.", pct: 100 },
};

/**
 * Inspection dates are calendar dates, not instants — they arrive from a
 * `<input type="date">` and are stored as UTC midnight. Formatting them in the
 * viewer's local zone renders the previous day for anyone west of UTC, which
 * would misdate the report. Always format these in UTC.
 */
export function formatInspectionDate(
  date: Date | null | undefined,
  style: "long" | "short" = "long",
): string {
  if (!date) return "—";
  return date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: style === "long" ? "long" : "short",
    day: "numeric",
    year: "numeric",
  });
}
