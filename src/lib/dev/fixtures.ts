import type { Finding, MediaItem, Report, Severity, CostBand } from "@/lib/db/schema";

/**
 * A realistic sample report used by the dev preview route so the client-facing
 * design can be worked on without spending money generating a real one.
 */

const IMG = (n: number) => `/sample/frame-${n}.jpg`;

type Seed = {
  section: string;
  title: string;
  severity: Severity;
  found: string;
  means: string;
  todo: string;
  location?: string;
  cost?: CostBand;
  at: number;
  quote?: string;
  glossary?: { term: string; plainEnglish: string }[];
  photo?: number;
};

const SEEDS: Seed[] = [
  {
    section: "electrical",
    title: "No GFCI protection at kitchen counter outlets",
    severity: "safety",
    found:
      "The two outlets serving the kitchen counter are standard receptacles with no GFCI protection, and there is no GFCI breaker at the panel covering this circuit.",
    means:
      "A GFCI outlet cuts power in a fraction of a second if electricity starts flowing somewhere it shouldn't — like through a person holding a wet appliance. Without one, a small kitchen accident near the sink can become a serious shock.",
    todo:
      "Have a licensed electrician install GFCI protection on the kitchen counter circuit. This is inexpensive and should be done before you move in.",
    location: "Kitchen, north counter run",
    cost: "under_500",
    at: 412,
    quote: "Neither of these counter outlets is GFCI protected, and I'm not seeing a GFCI breaker for them either.",
    glossary: [
      {
        term: "GFCI",
        plainEnglish:
          "Ground Fault Circuit Interrupter — an outlet or breaker that shuts off power instantly if it detects current leaking to ground. Required near water.",
      },
    ],
    photo: 1,
  },
  {
    section: "roof",
    title: "Asphalt shingles near the end of their service life",
    severity: "major",
    found:
      "Widespread granule loss across the south-facing slope, with curling at the edges of a number of shingles and exposed mat visible in several places.",
    means:
      "Asphalt shingles shed their protective granules as they age. Once the mat underneath is showing, the roof has months to a couple of years left rather than years. Water getting past it will reach the sheathing and then the framing.",
    todo:
      "Budget for a full roof replacement and get two or three quotes from roofing contractors. Ask them to inspect the sheathing once the old layer is off.",
    location: "South slope",
    cost: "over_10000",
    at: 47,
    quote: "You can see how much granule loss we've got here — this roof is at the end of its life.",
    glossary: [
      { term: "granule loss", plainEnglish: "The protective gravel-like coating wearing off the shingle surface." },
      { term: "sheathing", plainEnglish: "The wooden boards or plywood the shingles are nailed onto." },
    ],
    photo: 2,
  },
  {
    section: "plumbing",
    title: "Active drip at the water heater temperature and pressure valve",
    severity: "major",
    found:
      "The discharge pipe from the T&P valve is wet with mineral staining below it, and there was a visible drip during the inspection.",
    means:
      "That valve is the water heater's safety release. A drip usually means either it's releasing regularly because pressure is too high, or the valve itself is failing. Both are worth fixing — a stuck valve on a tank that over-pressurises is genuinely dangerous.",
    todo:
      "Have a plumber determine whether the cause is system pressure or the valve, and replace the valve. Ask them to check the expansion tank at the same time.",
    location: "Basement utility room",
    cost: "500_2500",
    at: 638,
    quote: "There's staining under this discharge pipe and I just watched it drip, so that T&P valve is passing water.",
    glossary: [
      {
        term: "T&P valve",
        plainEnglish:
          "Temperature and Pressure relief valve — the safety device that vents a water heater if it gets too hot or too pressurised.",
      },
    ],
    photo: 3,
  },
  {
    section: "grounds",
    title: "Ground slopes toward the foundation on the east side",
    severity: "minor",
    found:
      "The grade falls back toward the house along roughly twelve feet of the east wall, and there is a shallow depression next to the foundation.",
    means:
      "Soil should fall away from the house so rain drains off. When it slopes back, water collects against the foundation and works its way in over time. This is one of the most common causes of a wet basement, and one of the cheapest to fix.",
    todo:
      "Add soil to build the grade up so it drops about six inches over the first six feet from the wall. A landscaper can do this in an afternoon.",
    location: "East elevation",
    cost: "under_500",
    at: 205,
    quote: "See how the ground tips back toward the house here — that's going to send water right at the foundation.",
    photo: 4,
  },
  {
    section: "roofspace",
    title: "Insulation is thin and unevenly distributed",
    severity: "minor",
    found:
      "Blown-in insulation measures roughly four to six inches across the attic, with bare joists visible near the hatch and along the eaves.",
    means:
      "That's about half of what's typical for this climate. You'll feel it as higher heating bills and cold rooms below. It also raises the odds of ice damming in winter, where melt water refreezes at the roof edge and backs up under the shingles.",
    todo:
      "Have an insulation contractor top up to current recommended depth. This often pays for itself and there are frequently rebates available.",
    location: "Main attic",
    cost: "500_2500",
    at: 521,
    glossary: [
      {
        term: "ice damming",
        plainEnglish:
          "Snow melts on a warm roof, runs down, and refreezes at the cold edge — forming a dam that pushes water back under the shingles.",
      },
    ],
    photo: 5,
  },
  {
    section: "safety",
    title: "No smoke alarm in the lower-level bedroom",
    severity: "safety",
    found: "There is no smoke alarm installed in the finished bedroom on the lower level.",
    means:
      "Every sleeping room needs its own working alarm. A hallway alarm is not a substitute — with the bedroom door closed, it may not wake someone in time.",
    todo: "Install a smoke alarm in that bedroom. This is a same-day fix and costs very little.",
    location: "Lower-level bedroom",
    cost: "under_500",
    at: 742,
    photo: 6,
  },
  {
    section: "interior",
    title: "Cracked pane in the dining room window",
    severity: "minor",
    found: "A single diagonal crack runs across the lower pane of the dining room window. The seal appears intact.",
    means:
      "Not urgent, but a cracked pane loses efficiency and can fail suddenly. Since the seal still looks good, this is a straightforward glass replacement.",
    todo: "Have a glazier replace the pane. No rush unless it spreads.",
    location: "Dining room",
    cost: "under_500",
    at: 858,
    photo: 7,
  },
  {
    section: "hvac",
    title: "Furnace filter is heavily loaded",
    severity: "maintenance",
    found: "The filter is grey with accumulated dust and appears to have been in place well past its interval.",
    means:
      "A blocked filter makes the furnace work harder, which costs money and shortens its life. This is normal homeowner upkeep, not a defect.",
    todo: "Replace the filter and set a reminder for every three months.",
    location: "Basement mechanical room",
    cost: "under_500",
    at: 690,
  },
  {
    section: "hvac",
    title: "Furnace is approximately 14 years old",
    severity: "note",
    found: "The data plate indicates a manufacture date placing the unit at roughly 14 years old. It operated normally during the inspection.",
    means:
      "Gas furnaces typically run 15 to 20 years. This one is working fine, but it's in the second half of its life — worth knowing when you're planning ahead rather than something to act on now.",
    todo: "No action needed. Keep up annual servicing and start setting money aside for eventual replacement.",
    location: "Basement mechanical room",
    at: 671,
  },
  {
    section: "exterior",
    title: "Deck ledger appears to be fastened with nails rather than bolts",
    severity: "major",
    found:
      "The board attaching the deck to the house is fastened with nails at visible points. No through-bolts or structural screws were observed from below.",
    means:
      "The ledger is what holds the deck to the house. Nails can pull out under load, and ledger failure is the single most common cause of deck collapses — usually when the deck is full of people.",
    todo:
      "Have a contractor or structural engineer inspect the attachment and retrofit proper structural fasteners before using the deck for gatherings.",
    location: "Rear deck",
    cost: "500_2500",
    at: 289,
    quote: "I'm only seeing nails holding this ledger on, which isn't what you want to see.",
    glossary: [
      { term: "ledger", plainEnglish: "The horizontal board bolted to the house that carries one whole side of the deck." },
    ],
    photo: 8,
  },
];

export function makeFixture(): {
  report: Report;
  inspector: { name: string; email: string; companyName: string; phone: string; licenseNumber: string };
  findingRows: Finding[];
  mediaRows: MediaItem[];
} {
  const now = new Date();
  const reportId = "preview";

  const findingRows: Finding[] = SEEDS.map((s, i) => ({
    id: `f${i}`,
    reportId,
    orderIndex: i,
    section: s.section,
    title: s.title,
    severity: s.severity,
    whatWeFound: s.found,
    whatItMeans: s.means,
    whatToDo: s.todo,
    glossary: s.glossary ?? null,
    location: s.location ?? null,
    costBand: s.cost ?? null,
    timestampSec: s.at,
    timestampEndSec: null,
    transcriptQuote: s.quote ?? null,
    createdAt: now,
  }));

  const mediaRows: MediaItem[] = SEEDS.flatMap((s, i) =>
    s.photo
      ? [
          {
            id: `m${i}`,
            reportId,
            findingId: `f${i}`,
            type: "image" as const,
            orderIndex: 0,
            url: IMG(s.photo),
            pathname: null,
            posterUrl: IMG(s.photo),
            width: 1600,
            height: 1200,
            durationSec: null,
            timestampSec: s.at,
            caption: null,
            source: "frame" as const,
            createdAt: now,
          },
        ]
      : [],
  );

  const report = {
    termsVersion: null, termsAcceptedAt: null, modelImprovementConsent: null,
    id: reportId,
    slug: "preview",
    userId: "u1",
    propertyAddress: "42 Maple Street",
    propertyCity: "Ottawa",
    propertyRegion: "ON",
    propertyPostal: "K1S 3H4",
    clientName: "Jordan Reyes",
    clientEmail: "jordan@example.com",
    inspectionDate: new Date("2026-08-28T00:00:00Z"),
    status: "ready" as const,
    source: "web" as const,
    statusMessage: null,
    error: null,
    videoUrl: null,
    videoPathname: null,
    videoDurationSec: 1042,
    videoSizeBytes: null,
    audioUrl: null,
    audioPathname: null,
    transcriptProvider: "assemblyai",
    transcriptExternalId: null,
    transcript: null,
    analysis: {
      headline: "A structurally sound 1978 bungalow with an aging roof and a handful of safety items to clear.",
      overview:
        "This report covers a narrated walkthrough of the property carried out on August 28. It records what was visible and accessible on the day, organised by area of the house, with a photograph of each item.",
      conditionSummary:
        "For a house of this age the structure and mechanical systems are in reasonable shape and show signs of having been maintained. The roof is the significant expense on the horizon and should be planned for rather than deferred. The remaining items are a mix of quick safety fixes and ordinary upkeep, most of which can be handled inexpensively in the first few months.",
      topPriorities: [
        "Install GFCI protection on the kitchen counter outlets and add a smoke alarm to the lower-level bedroom — both are inexpensive and both are safety items.",
        "Get quotes for a roof replacement. The south slope is at the end of its life and this is the largest cost in the report.",
        "Have the deck ledger attachment inspected and properly bolted before using the deck for gatherings.",
        "Have a plumber address the dripping relief valve at the water heater.",
      ],
      positives: [
        "Foundation shows no signs of movement, cracking, or water entry.",
        "Electrical panel is a modern breaker panel with capacity to spare.",
        "Windows are mostly recent double-glazed units in good condition.",
        "Basement was dry throughout with no staining or musty odour.",
      ],
      scopeNotes:
        "The crawlspace under the rear addition could not be entered — the access hatch was blocked by stored belongings. The chimney was assessed from ground level only. Appliances were not tested beyond confirming they power on.",
    },
    coverImageUrl: IMG(2),
    passwordHash: null,
    passwordHint: "cedar-harbor-42",
    stripeSessionId: null,
    stripePaymentIntentId: null,
    amountCents: 3900,
    paidAt: now,
    publishedAt: now,
    createdAt: now,
    updatedAt: now,
  } satisfies Report;

  return {
    report,
    inspector: {
      name: "Dale Whitfield",
      email: "dale@northpointinspections.ca",
      companyName: "Northpoint Home Inspections",
      phone: "(613) 555-0142",
      licenseNumber: "ON-14829",
    },
    findingRows,
    mediaRows,
  };
}
