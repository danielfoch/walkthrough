/**
 * The sample walkthrough the landing page plays back. It is the narration of
 * the two-minute test video used for the end-to-end run, so the page and the
 * demo report agree with each other. Times are seconds into that recording.
 */
export const SAMPLE = { address: "42 Maple Street", durationSec: 115, findings: 7 };

export type Line = { t: number; text: string; callout?: number };

/** `callout` numbers the seven findings in the order the inspector names them. */
export const LINES: Line[] = [
  { t: 0, text: "Okay, starting the walkthrough at 42 Maple Street. We're out front looking at the roof." },
  { t: 6, text: "On the south slope there's heavy granule loss and the shingle edges are curling. I can see exposed mat in a couple of spots.", callout: 1 },
  { t: 14, text: "This roof is at the end of its life. You're going to want to budget for a full replacement." },
  { t: 22, text: "Moving around to the east side. Look at the grading here. The ground slopes back toward the foundation for about twelve feet.", callout: 2 },
  { t: 31, text: "That's going to send water right at the house. Easy fix, bring in some soil and build it up so it falls away." },
  { t: 40, text: "Here on the rear deck. The ledger board is attached with nails. I'm not seeing any through bolts or structural screws from underneath.", callout: 3 },
  { t: 49, text: "That's a safety concern. Get a contractor to properly bolt this before you have a crowd out here." },
  { t: 56, text: "Inside now, in the kitchen. Neither of these counter outlets is GFCI protected and I'm not seeing a GFCI breaker for them at the panel either.", callout: 4 },
  { t: 65, text: "Have a licensed electrician add GFCI protection. Cheap fix, do it before move in." },
  { t: 71, text: "Down in the basement at the water heater. There's mineral staining under the T and P discharge pipe and I just watched it drip.", callout: 5 },
  { t: 80, text: "So that relief valve is passing water. Plumber should look at whether it's pressure or the valve itself." },
  { t: 87, text: "Furnace is right here. Data plate puts it at about fourteen years old. It fired up fine, ran normally. Filter is pretty loaded, swap that out.", callout: 6 },
  { t: 101, text: "Last thing. The lower level bedroom has no smoke alarm. Every bedroom needs one. Same day fix.", callout: 7 },
  { t: 108, text: "Also I couldn't get into the crawlspace under the rear addition, the hatch was blocked with stored stuff, so that's a limitation of this inspection. That's the walkthrough." },
];

/** The three callouts that lift into full cards during the peak. */
export type Card = {
  callout: number;
  t: number;
  quote: string;
  severity: "safety" | "major" | "minor";
  severityLabel: string;
  section: string;
  title: string;
  means: string;
  photo: string;
};

export const CARDS: Card[] = [
  {
    callout: 1, t: 6,
    quote: "On the south slope there's heavy granule loss and the shingle edges are curling.",
    severity: "major", severityLabel: "Major defect", section: "Roof & Chimney",
    title: "Asphalt shingles near the end of their service life",
    means: "Once the mat under the granules is showing, the roof has months to a couple of years left, not years. Budget for a full replacement.",
    photo: "/sample/frame-2.jpg",
  },
  {
    callout: 4, t: 56,
    quote: "Neither of these counter outlets is GFCI protected and I'm not seeing a GFCI breaker for them at the panel either.",
    severity: "safety", severityLabel: "Safety hazard", section: "Electrical",
    title: "No GFCI protection at kitchen counter outlets",
    means: "A GFCI cuts power in a fraction of a second if current goes somewhere it shouldn't, like through a person at the sink. An electrician fixes this before move-in.",
    photo: "/sample/frame-1.jpg",
  },
  {
    callout: 5, t: 71,
    quote: "There's mineral staining under the T and P discharge pipe and I just watched it drip.",
    severity: "major", severityLabel: "Major defect", section: "Plumbing",
    title: "Active drip at the water heater relief valve",
    means: "That valve is the tank's safety release. A drip means pressure is high or the valve is failing. A plumber should check both.",
    photo: "/sample/frame-3.jpg",
  },
];

export function timecode(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
