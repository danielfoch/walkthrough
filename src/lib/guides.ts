/**
 * Free field guides. Short, practical, and honest about limits. Same body
 * format as course lessons (see components/Prose.tsx).
 */
export type Guide = {
  slug: string;
  title: string;
  summary: string;
  minutes: number;
  body: string;
  related?: { href: string; label: string }[];
};

export const GUIDES: Guide[] = [
  {
    slug: "narrating-a-walkthrough",
    title: "How to narrate a walkthrough so the report writes itself",
    summary: "The four things to say at every finding, and the habits that make a recording into a report.",
    minutes: 6,
    body: `Your recording is the report. Every sentence you say on site either becomes a finding or gets in the way of one. The habits below are what separate a two-hour video that produces a clean report from one that produces a mess.

## Say four things at every finding

Location, component, condition, consequence. "Rear deck. The ledger board is attached with nails, no bolts, no flashing. That's a collapse risk and needs a contractor before the deck is used for a gathering." Where it is, what it is, what is wrong with it, what it means and what to do. Say all four and the finding is done. Say two and someone has to guess the rest.

## Say the room, every time you move

"Inside now, in the kitchen." "Main bathroom." "Master bedroom." A water stain without a room is useless. The app prompts you for the room at each stop; if you are not using it, say it anyway.

## Point first, then talk

The photo for each finding is pulled from the moment you start describing it. Get the thing in frame, hold still for a beat, then say it. If you describe the drip while filming the ceiling, the report gets a photo of the ceiling.

## Say how bad it is, in words

"Safety concern." "Major expense." "Minor, but fix it." "Routine maintenance." "Normal for the age." Severity in the narration becomes severity in the report. Do not make anyone infer it.

## Say what you couldn't do

"I couldn't get into the crawlspace, the hatch is blocked with stored items." "I'm not walking this roof, it's wet." "Cooling wasn't tested, it's fifty degrees out." Stated limitations protect you and tell the buyer what to follow up. Unstated ones are read as "inspected, nothing found."

## Say the good things

"Foundation is solid, no cracks of concern." "Panel is modern and clean." A report with only problems reads as alarmist and the buyer cannot judge the house. Positives belong in the narration and they show up in the report.

## Finish with a summary

Before you stop: the three or four things that matter most, in order; what is in good shape; what to do before closing. That summary becomes the top of the report, and saying it while it is fresh produces better words than typing it later.

## Avoid

Filler. Talking to the agent instead of the recording. Describing things the camera is not looking at. Code citations. Talk to the buyer.`,
    related: [{ href: "/learn/narrating-and-reporting", label: "Module 11: Narrating and reporting" }, { href: "/checklist?view=route", label: "The checklist in walking order" }],
  },
  {
    slug: "reading-an-electrical-panel",
    title: "Reading an electrical panel without getting hurt",
    summary: "What to check with the cover on, when it is safe to take it off, and what you are looking for inside.",
    minutes: 7,
    body: `The panel is where inspectors get hurt and where the findings buyers care most about live. Do it in this order.

## With the cover on

Read the main breaker: 100, 150, or 200 amps. Read the brand. Federal Pacific Stab-Lok, Zinsco and Sylvania-Zinsco, and some Challenger and Bulldog Pushmatic panels have documented failure histories; name them and recommend an electrician's evaluation. Look at the location (not a bathroom or clothes closet), the working clearance, rust or water stains, and whether the cover is intact with no missing screws or open knockouts.

## Decide whether to open it

Test the cover with a non-contact voltage tester. Confirm the floor is dry. Look for scorching, melted plastic, or water. Listen for buzzing. If any of those are present, or the cover will not come off without force, leave it on and say so in the report. Remove rings and watches. Hold the cover with both hands as the last screw comes out; it is heavier than it looks.

## Inside

Do not touch anything. Look for:

- Double-tapped breakers: two wires under one screw on a breaker not rated for it.
- Overfusing: a breaker larger than its wire. Thirty amps on fourteen gauge, twenty on fourteen gauge in most cases.
- Scorching, melted insulation, or discoloured bus bars.
- Aluminum branch wiring: dull silver conductors on 15 and 20 amp circuits, or AL on the cable jacket.
- Open knockouts and missing filler plates where breakers were removed.
- Two neutrals under one screw on the neutral bar.
- In a sub-panel, neutrals and grounds on the same bar, or the bonding screw left in.
- The grounding electrode conductor leaving the panel, and where it goes.

## Say it plainly

"Two hundred amp service, Square D panel, grounded to the water main with a bond across the meter. Cover off. Two double-tapped breakers on the left and a thirty amp breaker on fourteen gauge wire feeding the bedroom circuit. Some scorching at the bottom of the bus. Recommend an electrician correct the double taps and the overfused circuit and evaluate the bus."

## Never

Never touch the service entrance conductors, the lugs, or the bus. Never operate the main breaker. Never work in a panel with water in it.`,
    related: [{ href: "/learn/electrical", label: "Module 5: Electrical" }, { href: "/checklist#section-electrical", label: "Electrical checklist" }],
  },
  {
    slug: "roof-from-the-eave",
    title: "Inspecting a roof from a ladder at the eave",
    summary: "How to inspect most of a roof without walking it, and what to say about what you could not see.",
    minutes: 6,
    body: `You do not have to walk a roof to inspect it well. A ladder at each accessible eave, binoculars, and a methodical eye cover most of what matters, and you say clearly what you could not see.

## Set up

Ladder at four to one, three feet above the gutter, on firm ground, footed if anyone is with you. Start at the front eave. Say: "Looking at the roof from the ladder at the front eave. I'm not walking it." Then say why: pitch, wet, tile, brittle, or policy.

## From each eave, look at

- The covering: granule loss, curling, cracking, missing tabs, exposed mat, patches, moss.
- The edge: drip edge present and into the gutter, fascia rot behind the gutter, gutter condition.
- The first few feet of every valley, and any flashing you can see.
- The plane: sight along it for sag or waviness.
- Penetrations within reach of the eye: vent boots, exhaust caps.

## From the ground with binoculars

The ridge, the upper slopes, the chimney (crown, mortar, cap, flashing), skylights, and any penetrations you could not see from the eave. Walk the whole house doing this before you decide the roof is fine.

## What you will miss

The upper reaches of flashing, the chimney's back side, the inside of valleys, and small penetrations on the far slope. Say so: "The rear slope and the back of the chimney were not visible from any accessible vantage point." A buyer who reads that knows what to ask a roofer.

## The attic finishes the job

Stains and daylight from below tell you where the roof leaks even when you cannot see the top. Match every attic stain to a penetration above it.

## Remaining life

Say it as an opinion based on wear. "Architectural shingles, second half of life, roughly five years." Not a guarantee. Not a date.`,
    related: [{ href: "/learn/grounds-decks-and-roofing", label: "Module 3: Grounds, decks and roofing" }, { href: "/checklist#section-roof", label: "Roof checklist" }],
  },
  {
    slug: "moisture-meter",
    title: "Using a moisture meter properly",
    summary: "What the number means, where to put it, and how to describe the result without overclaiming.",
    minutes: 5,
    body: `A moisture meter turns "that looks like a stain" into "that is wet" or "that is dry." Used well it is the most persuasive tool in the kit; used badly it produces false alarms.

## Two kinds

Pin meters push two pins into the material and read electrical resistance; they read the surface and just below, and they leave holes. Pinless meters read a field a half inch or so deep through the surface without marking it, but they are fooled by metal, foil, and dense materials behind the surface. Most inspectors carry a pinless meter and use pins to confirm.

## Calibrate your expectations, not the meter

Read a known-dry area of the same material first, in the same room. Then read the suspect area. It is the difference that matters. A pinless reading of 20 on dry drywall and 45 on the stain is a wet stain. A reading of 45 everywhere on a wall is a wall with something behind it, not a wet wall.

## Where to put it

Every stain. The base of every finished basement wall, every few feet. The floor at the base of each toilet. The wall around tubs and showers, low. Window sills and the wall below them. The ceiling below every bathroom. Subfloor under sinks, from below where you can.

## How to say it

"The stain on the living room ceiling reads elevated with the moisture meter, about double the dry reading next to it, so it is wet now, not just historical." Or: "Reads the same as the surrounding ceiling, so it is dry today." Say elevated or dry, say compared to what, and do not quote a percentage as if it were a laboratory number.

## What it cannot tell you

Why it is wet, whether it was wet last week, what is behind the wall, or whether there is mould. It tells you wet or dry, here, now.`,
    related: [{ href: "/learn/attic-insulation-and-environment", label: "Module 9: Moisture and environment" }],
  },
  {
    slug: "decks",
    title: "The ten-minute deck inspection",
    summary: "The order to look, what fails, and how to describe a deck that could hurt someone.",
    minutes: 5,
    body: `Deck collapses hurt people every summer, and nearly all of them start at the ledger. Give the deck ten minutes in this order.

## 1. Get underneath

Before you look at the boards or the railing, get under the deck and look at where it meets the house. The ledger should be fastened with through-bolts or structural screws in a staggered pattern into the house rim joist, with metal flashing above it. Nails only: safety finding. No flashing: rot finding. Attached to brick veneer or a cantilever: structural finding.

## 2. Posts and beams

Posts should stand on footings with metal bases, not in soil. Beams should be in post caps or on notched posts with bolts, not toe-nailed. Look at the connection from below and push on the post.

## 3. Joists and hangers

Joist hangers with every hole nailed. Joists bearing on the beam, not hung from its side. Rot at cut ends, where water sits.

## 4. The surface

Rot at board ends, popped fasteners, boards that flex. Stairs with even risers, secure treads, a handrail you can wrap your hand around.

## 5. Guards

Required over thirty inches above grade. Thirty-six inches high, balusters passing no four-inch sphere, firm when pushed. Most failures are the post connection: bolted through the rim only, no blocking, it moves.

## Say it

"Rear deck, about four feet above grade. Ledger is nailed, no bolts, no flashing. Posts are on soil. Guard moves when pushed; balusters are six inches apart. Safety finding: have a contractor properly bolt and flash the ledger, footings under the posts, and bring the guard up to standard before the deck is used for a gathering."`,
    related: [{ href: "/learn/grounds-decks-and-roofing", label: "Module 3: Grounds, decks and roofing" }, { href: "/checklist#section-grounds", label: "Grounds and decks checklist" }],
  },
  {
    slug: "what-to-tell-a-first-time-buyer",
    title: "What a first-time buyer needs from a report",
    summary: "How to structure a report so someone who has never owned a house can act on it.",
    minutes: 5,
    body: `A first-time buyer reads the report at the kitchen table with a decision in front of them and no vocabulary for what they are reading. Write for that reader and every other reader is served too.

## Lead with the three things that matter

A report that opens with forty findings in section order buries the roof under the doorbell. Open with what to deal with first, in order, in plain words. Walkthrough's report does this by design: the priorities, then the counts, then the sections.

## Tell them what is fine

Buyers need the balance. "Foundation shows no movement, panel is modern, windows are recent" is as important to a decision as the defects.

## Every finding in three parts

What we found. What it means for you. What to do about it. The middle part is the one buyers cannot write themselves, and it is the one that makes a report worth paying for.

## Severity that means something

Five levels, used honestly. Safety, major, minor, maintenance, observation. If everything is red, nothing is.

## A photo of each thing

Not the room. The thing.

## Trade words decoded

The first time you write "T&P valve," say what it is in a few words. A buyer who has to look things up stops reading.

## Name the trade and the urgency

"Licensed electrician, before move-in." "Roofer, budget for it within the year." "Plumber, when convenient." A recommendation without a who and a when is a shrug.

## Say what wasn't inspected

The crawlspace you could not enter, the roof you looked at from the ground, the systems that were off. A buyer who knows the gaps can close them.`,
    related: [{ href: "/learn/narrating-and-reporting", label: "Module 11: Writing findings" }],
  },
];

export function guideBySlug(slug: string) {
  return GUIDES.find((g) => g.slug === slug);
}
