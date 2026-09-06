import type { Module } from "../types";

export const m05: Module = {
  slug: "electrical",
  number: 5,
  title: "Electrical",
  summary: "Service, panels, the brands to name, wiring types, and the protection a house should have.",
  lessons: [
    {
      slug: "service-and-panel",
      title: "Service and the panel",
      minutes: 11,
      body: `Electricity is the section clients fear most and understand least. Your job is to describe it in a way that leads to the right electrician visit.

## Service

Overhead or underground. The main breaker rating tells you the service size: 100 amps is adequate for a small house without electric heat, 200 is typical for a modern house. Note the service cable condition outside (frayed, touching the roof, tree contact), the mast, the weatherhead, and the meter base.

## Grounding and bonding

Find the grounding electrode conductor leaving the panel and confirm it goes to a rod, a plate, or the metal water service, and that the water pipe is bonded around the meter. Missing grounding is a safety finding.

## The panel brands you must name

Federal Pacific Electric Stab-Lok panels have a documented history of breakers that fail to trip. Zinsco and Sylvania-Zinsco panels have bus bars that corrode and breakers that weld to them. Some Challenger and Bulldog Pushmatic panels have similar histories. Name the brand, say plainly that it has a documented failure history, and recommend an electrician's evaluation; most electricians will recommend replacement. Do not soften this.

## Opening the cover

Only if it is safe: test the cover, dry floor, no scorching or water, no buzzing. Inside, look for double-tapped breakers (two wires under one screw), breakers larger than the wire they protect (a 30 amp breaker on 14 gauge wire), scorching or melted insulation, oxidised aluminum branch wiring, open knockouts, missing filler plates, and two neutrals under one screw. In a sub-panel, the neutrals must be separate from the grounds and the neutral bar isolated from the box.

## Location and clearance

Not in a bathroom or a clothes closet. Thirty inches of width, three feet in front, working height. Rust or water stains inside the panel mean water is getting in through the conduit or the mast.

## What the client needs

The service size and whether it is enough, the panel brand and whether it is a known problem, the grounding, and the list of interior defects, each with a plain-language consequence. "A thirty amp breaker on fourteen gauge wire means the wire can overheat before the breaker trips. That is a fire hazard and an easy fix for an electrician."`,
      keyPoints: [
        "Service size from the main breaker; grounding electrode and water bond confirmed.",
        "Federal Pacific, Zinsco, and related brands: name them, state the history, recommend evaluation.",
        "Open the cover only when safe; look for double taps, overfusing, scorching, aluminum, open knockouts.",
      ],
      checklist: ["electrical-01", "electrical-02", "electrical-03", "electrical-04", "electrical-05"],
    },
    {
      slug: "wiring-types",
      title: "Wiring types and what each one means",
      minutes: 9,
      body: `Houses carry every generation of wiring that was ever installed in them. Identify what you see and say what it implies.

## Modern non-metallic cable

Plastic-sheathed copper. The default since the 1960s. Look for physical damage, open splices, cable exposed where it can be hit, and cable stapled too tightly.

## Cloth-covered cable

Rubber insulation under a cloth jacket, common before about 1960. The rubber becomes brittle and crumbles when disturbed. It is not automatically a defect, but any handling risks exposing conductors, and insurers ask about it.

## Knob-and-tube

Individual conductors on ceramic knobs, no ground. Original in houses before about 1950. It is a problem when it is buried in insulation (it depends on air to cool), when it has been spliced into modern wiring, and when it is still carrying modern loads. Report it as present, say whether it is active, note any insulation contact, and recommend an electrician's evaluation. Many insurers require replacement.

## Aluminum branch wiring

Solid aluminum conductors in 15 and 20 amp circuits, installed roughly 1965 to 1973. Aluminum expands and contracts more than copper, oxidises, and loosens at terminations, which overheat. Look for the word ALUMINUM or AL on the cable jacket in the panel. Report it as a fire risk requiring evaluation; the accepted repairs are specific connectors (COPALUM or AlumiConn) at every termination, or rewiring. Aluminum in large feeders (the service, the range, the dryer) is normal and different.

## Armoured cable and conduit

Metal-clad cable and conduit are fine when intact. Look for cable pulled out of boxes and conduit that has separated.

## The findings that matter regardless of type

Open splices outside a box. Junction boxes without covers. Extension cords used as permanent wiring. Cable draped where it can be damaged. Abandoned wiring that is still live.`,
      keyPoints: [
        "Knob-and-tube: report presence, activity, insulation contact; recommend evaluation.",
        "Aluminum branch wiring (1965–73): a fire risk needing specific connectors or rewiring.",
        "Open splices, uncovered boxes, and extension-cord wiring are defects in any house.",
      ],
      checklist: ["electrical-06", "electrical-07", "electrical-12", "roofspace-06"],
    },
    {
      slug: "protection",
      title: "GFCI, AFCI, outlets and fixtures",
      minutes: 8,
      body: `Most of what protects people from electricity in a house was invented after the house was built. Report what is there, what is missing, and where the missing protection matters most.

## GFCI

Ground-fault circuit interrupters cut power in milliseconds when current leaks to ground, which is how they prevent electrocution near water. They are required at kitchen counters, in bathrooms, in garages, outdoors, in unfinished basements, in laundry areas, and within six feet of any sink. Test every one: press test, confirm it trips, reset it. Note every required location where it is missing. Missing GFCI at a kitchen counter or a bathroom is a safety finding in any house, regardless of age, because the fix is cheap and the hazard is real.

## AFCI

Arc-fault breakers detect the arcing that starts fires in damaged cords and loose connections. Newer houses require them on bedroom and most living-area circuits. In an older house their absence is not a defect; mention them as an upgrade.

## Outlet testing

Use a plug-in tester in a sample of outlets in every room. Open ground, reversed polarity, and hot-neutral reversed are wiring errors. Two-prong outlets are ungrounded and are typical of older houses; a three-prong outlet on an ungrounded circuit is a defect because it promises a ground that is not there. Note outlets that are loose, painted over, cracked, or warm.

## Fixtures and switches

Operate every switch. A light that does not work may be a bulb; say so rather than calling it a defect. Fixtures hanging by their wires, missing cover plates, and ceiling fans that wobble are findings. Over a tub or shower, the fixture must be rated for wet locations and no switch should be reachable from the water.

## Smoke and CO alarms

Wired alarms should be interconnected: test one and the others sound. Coverage rules are in the safety module; here, confirm the wiring works.`,
      keyPoints: [
        "GFCI required near water and outdoors; test every one; missing at a counter or bath is a safety finding.",
        "Three-prong outlets on ungrounded circuits are defects; two-prong outlets are a note.",
        "Wet-rated fixtures over tubs; no switch reachable from the water.",
      ],
      checklist: ["electrical-08", "electrical-09", "electrical-10", "electrical-11", "electrical-13"],
    },
  ],
  questions: [
    {
      id: "m05-q1",
      prompt: "A Federal Pacific Stab-Lok panel should be reported as:",
      options: [
        "A normal panel of its era",
        "A brand with a documented history of breakers failing to trip; recommend an electrician's evaluation",
        "Acceptable if no breakers have tripped recently",
        "A cosmetic concern",
      ],
      answer: 1,
      explain: "The failure history is well documented. Say the brand, say the history, recommend evaluation.",
    },
    {
      id: "m05-q2",
      prompt: "A 30 amp breaker protecting 14 gauge wire is:",
      options: ["Correct for a dryer circuit", "Overfusing: the wire can overheat before the breaker trips", "Acceptable if the wire is copper", "A grounding problem"],
      answer: 1,
      explain: "14 gauge wire is rated for 15 amps. The breaker must protect the wire, not the appliance.",
    },
    {
      id: "m05-q3",
      prompt: "In a sub-panel, neutrals and grounds should be:",
      options: ["Bonded together on one bar", "Separated, with the neutral bar isolated from the enclosure", "Connected to the water pipe", "Left unconnected"],
      answer: 1,
      explain: "Neutral and ground bond only once, at the service. In a sub-panel they must be separate.",
    },
    {
      id: "m05-q4",
      prompt: "Solid aluminum branch wiring installed around 1970 is a concern because:",
      options: [
        "Aluminum conducts poorly",
        "It expands, oxidises, and loosens at terminations, which overheat",
        "It is always undersized",
        "It cannot be grounded",
      ],
      answer: 1,
      explain: "Loose, oxidised terminations overheat. Accepted repairs are specific connectors at every termination or rewiring.",
    },
    {
      id: "m05-q5",
      prompt: "Knob-and-tube wiring becomes a particular hazard when:",
      options: ["It is over 50 years old", "It is buried in insulation", "It is installed in conduit", "It has porcelain knobs"],
      answer: 1,
      explain: "It depends on free air to cool. Buried in insulation, it overheats.",
    },
    {
      id: "m05-q6",
      prompt: "GFCI protection is required at all of the following EXCEPT:",
      options: ["Kitchen counter outlets", "Bathroom outlets", "A bedroom outlet far from any water", "Exterior outlets"],
      answer: 2,
      explain: "GFCI is about water. Bedrooms are where AFCI, not GFCI, is required in newer homes.",
    },
    {
      id: "m05-q7",
      prompt: "A three-prong outlet that tests \"open ground\" in a 1950s house is:",
      options: ["Normal for the age", "A defect, because it promises a ground that is not there", "Only a concern for computers", "Acceptable if a GFCI is added"],
      answer: 1,
      explain: "Two-prong outlets honestly show no ground. A three-prong on an ungrounded circuit misleads. (A GFCI can be a permitted fix, with a 'no equipment ground' label.)",
    },
    {
      id: "m05-q8",
      prompt: "You find an open splice, wire nuts exposed, in the basement ceiling with no box. This is:",
      options: ["Common and acceptable in unfinished space", "A defect: every splice must be in a covered box", "Acceptable if the wires are taped", "A low-voltage issue"],
      answer: 1,
      explain: "Boxes contain the heat and sparks of a failed splice. Open splices are a fire hazard anywhere.",
    },
  ],
};
