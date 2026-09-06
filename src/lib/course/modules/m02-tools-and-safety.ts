import type { Module } from "../types";

export const m02: Module = {
  slug: "tools-and-safety",
  number: 2,
  title: "Tools, safety, and the site routine",
  summary: "The kit, the hazards that hurt inspectors, and a repeatable order through the house so nothing gets skipped.",
  lessons: [
    {
      slug: "the-kit",
      title: "The kit",
      minutes: 7,
      body: `You can do a competent inspection with a short list of tools. Everything beyond it is convenience.

## The essentials

- A bright flashlight, and a spare. Most of what you find, you find with a light.
- A plug-in outlet tester with a GFCI test button.
- A non-contact voltage tester, for confirming a panel cover or a fixture is not energised before you touch it.
- A moisture meter, pin or pinless. It turns "that looks like a stain" into "that is wet" or "that is dry."
- A screwdriver set, including the square and hex drivers panels and covers use.
- A ladder that reaches the eaves of a two-storey house safely, and a smaller one for attic hatches.
- A tape measure, a level or a marble, and a probe (an awl or a screwdriver) for soft wood.
- Binoculars for roofs you cannot reach.
- A thermometer for the air conditioning temperature split.
- A phone that records video. With Walkthrough, the phone is also the report.

## Personal protective equipment

Gloves, safety glasses, knee pads, coveralls for crawlspaces, a respirator rated for dust and mould (N95 at minimum, a half-mask with P100 cartridges for bad crawlspaces), and boots. Bring a change of clothes.

## What you do not need

Thermal cameras, drones, and gas detectors are useful and they are not required by any standard. Buy them when the business justifies them, and learn what their readings mean before you put them in a report. A thermal image of a cold spot is not a finding until you know why it is cold.

## Consumables

Batteries, a smoke pencil or incense for draft testing, a marble, painter's tape for marking, hand sanitiser, and shoe covers for occupied homes.`,
      keyPoints: [
        "A flashlight, outlet tester, moisture meter, ladder, probe and a phone do most of the work.",
        "PPE is not optional: crawlspaces and attics are where inspectors get hurt and sick.",
        "Advanced tools are useful only when you understand what their readings mean.",
      ],
    },
    {
      slug: "hazards",
      title: "The hazards that hurt inspectors",
      minutes: 9,
      body: `Falls, electricity, confined spaces, and biological hazards account for most inspector injuries. None of them are worth a finding.

## Ladders and roofs

Set the ladder at the right angle (one foot out for every four feet up), on firm ground, tied off or footed where possible, and extending three feet above the landing. Do not walk a roof that is wet, frosted, steep enough that you hesitate, made of tile or slate, or that flexes underfoot. Say in the report that you did not walk it and why. A roof inspected from a ladder at the eaves with binoculars is a legitimate inspection.

## Electricity

Never touch the service entrance conductors, the meter, or anything inside the panel other than the cover screws. Before removing a cover, check the cover itself with a non-contact tester, stand on a dry surface, and stop if you see scorching, water, or hear buzzing. Wear no rings or watches at the panel. If a cover will not come off without force, leave it on and say so.

## Confined spaces

Crawlspaces and attics can hold standing water over live wiring, animals, wasp nests, sewage, and mould. Enter only with light, a respirator, and a plan to get out. Do not enter a crawlspace with standing water or a strong smell of gas or sewage. In attics, step only on framing; ceilings do not hold weight.

## Biological and chemical

Rodent droppings, bird and bat guano, mould, asbestos in pipe wrap and vermiculite, and lead in old paint. Do not disturb suspect materials. Wear the respirator. Wash before you eat.

## Dogs, occupants and the unexpected

Ask before the inspection whether pets will be present. Do not open a door a dog is behind. Do not enter a room an occupant asks you to stay out of; note it as a limitation. Leave a house that feels unsafe.`,
      keyPoints: [
        "Ladder at 4:1, three feet above the landing; do not walk roofs you hesitate on.",
        "Never touch conductors; test the panel cover before removing it; stop if anything looks wrong.",
        "Crawlspaces and attics need light, a respirator, and a way out. Do not disturb suspect materials.",
      ],
      checklist: ["roof-01", "electrical-03", "structure-01", "roofspace-01"],
    },
    {
      slug: "the-routine",
      title: "A routine you never deviate from",
      minutes: 8,
      body: `Inspectors miss things because they wander. The cure is a fixed order, walked the same way every time, so that a missing step feels wrong. The Walkthrough route is one such order; use it or write your own, but never improvise.

## Outside first

Start at the curb, say the address and the conditions, and walk the perimeter in one direction: front, right side, rear, left side. At each wall, look at the same things in the same order: grade, foundation, cladding, openings, penetrations, and up to the eaves. Then the roof. Then the garage. Doing the outside first means you know where the water goes before you find the stain inside.

## Then the living space, room by room

Say the room name every time you move. In every room: ceiling, walls, floor, windows, doors, outlets, lights, and anything specific to the room. Kitchens and bathrooms get their own longer lists. Test every window and every door.

## Then the mechanicals

Panel, water heater, heating and cooling, plumbing, foundation and structure. These are the sections clients care most about, and the ones that take the most explanation, so give them time.

## Then the attic, then a safety sweep, then the summary

The attic last because you are dirty afterwards. The safety sweep because alarms and guards are the things that get forgotten. The summary because it becomes the top of the report, and saying it out loud while it is fresh produces better words than typing it later.

## Timing

A typical detached house of two to three thousand square feet takes two to three hours on site. Condos take under an hour. If a house is taking much longer, you are either finding a lot or wandering; be honest about which.`,
      keyPoints: [
        "A fixed order, walked the same way every time, is the single best defence against missing things.",
        "Outside first, then rooms, then mechanicals, then attic, then a safety sweep, then the summary.",
        "Say the room name every time you move.",
      ],
      checklist: ["other-04"],
    },
  ],
  questions: [
    {
      id: "m02-q1",
      prompt: "The correct ladder angle is roughly:",
      options: ["One foot out for every two feet up", "One foot out for every four feet up", "One foot out for every eight feet up", "Vertical, against the wall"],
      answer: 1,
      explain: "The 4:1 rule. Steeper risks tipping back; shallower risks the base sliding out.",
    },
    {
      id: "m02-q2",
      prompt: "Before removing an electrical panel cover you should:",
      options: [
        "Turn off the main breaker",
        "Check the cover with a non-contact voltage tester, confirm a dry floor, and look for scorching or water",
        "Remove your shoes",
        "Ask the seller for permission",
      ],
      answer: 1,
      explain: "A cover can be energised by a fault. Test it, stand on a dry surface, and stop if anything looks wrong. Do not operate the main.",
    },
    {
      id: "m02-q3",
      prompt: "A crawlspace has two inches of standing water and you can see an extension cord running through it. You should:",
      options: ["Enter in rubber boots", "Enter only as far as the water", "Not enter, report it as not entered and why, and recommend evaluation", "Unplug the cord first, then enter"],
      answer: 2,
      explain: "Water plus electricity is a lethal combination. Report the limitation and recommend the space be made safe and inspected.",
    },
    {
      id: "m02-q4",
      prompt: "Which tool turns a suspected stain into a finding you can state with confidence?",
      options: ["A thermal camera", "A moisture meter", "Binoculars", "A level"],
      answer: 1,
      explain: "A moisture meter tells you whether the material is wet now. A thermal camera shows temperature, which needs interpretation.",
    },
    {
      id: "m02-q5",
      prompt: "The main reason to inspect the exterior before the interior is:",
      options: ["It is faster", "Clients expect it", "You learn where water goes before you find the stains inside", "Ladders are easier to carry at the start"],
      answer: 2,
      explain: "Grading, downspouts, and flashing explain most interior moisture findings. Seeing them first makes the interior make sense.",
    },
    {
      id: "m02-q6",
      prompt: "In an attic, you should step:",
      options: ["On the drywall between joists, carefully", "Only on framing members", "Anywhere the insulation is thin", "On the ductwork"],
      answer: 1,
      explain: "Ceilings do not carry a person. Framing does.",
    },
  ],
};
