import type { Module } from "../types";

export const m06: Module = {
  slug: "plumbing",
  number: 6,
  title: "Plumbing",
  summary: "Supply and drain materials, the water heater, fuel piping, and the fixture tests that find leaks.",
  lessons: [
    {
      slug: "supply-and-drain",
      title: "Supply and drain: materials and what they tell you",
      minutes: 10,
      body: `Plumbing findings come in two families: what the pipe is made of, and whether water is where it should be. Name the material first, because some materials are findings on their own.

## Supply materials

Copper is the norm; look for green corrosion at joints and pinhole leaks, and for a dielectric union where it meets steel. Galvanized steel rusts from the inside, reducing flow to a trickle and eventually leaking; a house with galvanized supply gets a note about replacement. PEX is fine unless it is exposed to sunlight. CPVC gets brittle with age. Polybutylene, a grey plastic used from the late 1970s to the mid 1990s, has a well-documented failure history at its fittings; report it as present and recommend an evaluation, because insurers care and so should the buyer.

Lead service pipes still exist in older cities. A dull grey, soft pipe entering the house that scratches silver is lead; report it as a health concern and recommend the water utility be contacted.

## Drain, waste and vent materials

ABS (black) and PVC (white) are modern. Cast iron stacks rust and crack along the bottom; look at the base of the stack and any horizontal runs. Galvanized drains rust through. Orangeburg, a tar-impregnated fibre pipe used for sewer laterals into the 1970s, deforms and collapses; if the house is of that era, recommend a sewer scope regardless.

## The connections that are wrong

ABS glued to PVC (the cements are different; use a transition coupling), S-traps (they siphon), accordion drains (they clog and cannot be cleaned), missing traps, and air admittance valves used where a real vent is required.

## Flow and drainage tests

Run the highest fixture with a second fixture open and watch for the drop. Fill sinks and tubs and drain them. Flush every toilet. Listen for gurgling at other fixtures, which means venting or a partial blockage. Check the pressure at a hose bib: over 80 psi needs a regulator, and a closed system with a regulator needs an expansion tank.

## Where to look for leaks

Under every sink with a light, at every visible joint, at the base of the stack, behind the toilet, and on ceilings below bathrooms. Old stains that are dry are historical; say so. Wet is a finding.`,
      keyPoints: [
        "Name the material: galvanized, polybutylene, lead service, cast iron, Orangeburg are findings in themselves.",
        "S-traps, accordion drains, ABS-to-PVC glue joints, and improper AAVs are the common wrong connections.",
        "Run fixtures together, fill and drain, flush everything, and check pressure over 80 psi.",
      ],
      checklist: ["plumbing-01", "plumbing-02", "plumbing-03", "plumbing-04", "plumbing-05", "plumbing-06", "plumbing-07", "plumbing-08"],
    },
    {
      slug: "water-heaters",
      title: "Water heaters",
      minutes: 9,
      body: `A tank water heater lasts eight to twelve years, and most of what goes wrong with one is visible from the front.

## Age and capacity

Decode the serial number for the manufacture date; manufacturers use different formats, and a quick reference chart is worth keeping. Forty gallons suits a small household; a large family with a soaker tub may need more. Note tankless units and ask for the service history, because they need descaling.

## The temperature and pressure relief valve

The T&P valve opens if the tank gets too hot or too pressurised, which is what stops a tank becoming a rocket. It needs a discharge pipe of rigid metal or CPVC, the same size as the valve outlet, running down to within six inches of the floor or to the outside, with no threads, cap, or reduction at the end. A valve that drips leaves mineral staining below it; it is either failing or the system pressure is too high, and both need a plumber.

## Venting

For an atmospheric gas heater: the draft hood sits on top, the vent connector rises from it with a slope of a quarter inch per foot, the joints are screwed, and nothing is rusted through. A disconnected vent spills carbon monoxide into the house; that is an immediate safety finding. Check draft with a smoke pencil or a mirror at the hood. Power-vent and direct-vent units use PVC; check it is supported and terminates outside with clearances from openings.

## Connections and condition

Rust at the base, corrosion at the fittings, a drain pan where the heater is above living space, an expansion tank on any closed system, seismic straps where the jurisdiction requires them, a gas shutoff and a proper flexible connector, and the burner chamber free of soot and heavy rust.

## What to say

"Gas water heater, forty gallons, about eleven years old. There's mineral staining under the T and P discharge pipe and I just watched it drip. Vent connector is intact and drafting. Some rust at the base. It is near the end of typical life; budget for replacement and have a plumber address the relief valve now."`,
      keyPoints: [
        "Decode the date; eight to twelve years is typical life.",
        "The T&P discharge: right material, full size, to six inches of the floor, no cap or threads. Dripping means a plumber.",
        "A disconnected or rusted vent on a gas heater is a carbon monoxide hazard and an immediate finding.",
      ],
      checklist: ["plumbing-09", "plumbing-10", "plumbing-11", "plumbing-12"],
    },
    {
      slug: "fuel-and-fixtures",
      title: "Fuel piping, fixtures and laundry",
      minutes: 8,
      body: `## Gas piping

Black iron is the standard. Corrugated stainless steel tubing (CSST, usually yellow) is common in newer houses and must be bonded to the electrical grounding system; unbonded CSST has been damaged by lightning strikes. Look for the bonding clamp near where the gas enters the house. Every appliance needs a shutoff and a sediment trap (drip leg). Copper gas piping is permitted in some places and not others. If you smell gas, stop, leave the house, and call the utility; do not operate switches.

## Oil and propane

Oil tanks: age, rust bloom on the bottom, legs, leaks at the filter, and the fill and vent pipes. Insurers increasingly refuse old single-wall tanks. Abandoned underground tanks are an environmental liability; look for old fill pipes in the yard. Propane tanks have distance rules from the house and openings; note the regulator and the line condition.

## Fixtures

Operate everything. Drips, loose faucets, stiff shutoffs, hot and cold reversed, and cross connections: a hose bib with no vacuum breaker, a handheld shower head that can lie in a full tub, a water softener drain that dips into the standpipe. Backflow is a public health issue and the fix is a cheap device.

## Wells

If the house is on a well: locate the pressure tank and switch, note the pump cycling, and recommend a bacteria and nitrate test before closing, every time. A waterlogged pressure tank short-cycles the pump.

## Laundry

Rubber washer hoses bulge and burst; recommend braided. A drain pan under a washer above living space. A standpipe with a trap, at the right height. The dryer duct must be rigid or semi-rigid metal, never foil or vinyl, as short and straight as possible, and clear of lint at the termination. Lint fires are common and this is the finding that prevents them.`,
      keyPoints: [
        "CSST must be bonded; every appliance needs a shutoff and a drip leg; a gas smell means leave and call.",
        "Cross connections (hose bibs, handheld showers) are cheap fixes for a real hazard.",
        "Dryer ducts: rigid metal, short, clean. Foil and vinyl are fire findings.",
      ],
      checklist: ["plumbing-13", "plumbing-14", "plumbing-15", "plumbing-16", "plumbing-17", "plumbing-18"],
    },
  ],
  questions: [
    {
      id: "m06-q1",
      prompt: "Grey plastic supply piping from a house built in 1988 is most likely:",
      options: ["PEX", "CPVC", "Polybutylene, which has a documented failure history", "Lead"],
      answer: 2,
      explain: "Polybutylene was common from the late 1970s to mid 1990s and fails at its fittings. Report it and recommend evaluation.",
    },
    {
      id: "m06-q2",
      prompt: "A T&P relief valve discharge pipe should:",
      options: [
        "Be capped to prevent drips",
        "Terminate within six inches of the floor or outside, full size, with no threads or cap",
        "Be reduced to a smaller diameter to increase pressure",
        "Connect directly to the sewer",
      ],
      answer: 1,
      explain: "The discharge must be able to release freely and safely. Caps, threads, reductions and short pipes are all defects.",
    },
    {
      id: "m06-q3",
      prompt: "Mineral staining and dripping below a water heater's relief valve discharge indicates:",
      options: ["Normal condensation", "The valve is passing water: either failing or the system pressure is too high", "The tank is full", "The vent is blocked"],
      answer: 1,
      explain: "A relief valve should not drip. Either it is failing or something is making it open. Both need a plumber.",
    },
    {
      id: "m06-q4",
      prompt: "The vent connector on an atmospheric gas water heater has separated from the draft hood. This is:",
      options: ["A minor maintenance item", "A carbon monoxide hazard requiring immediate correction", "Normal on older units", "Only a concern in winter"],
      answer: 1,
      explain: "Combustion gases are spilling into the living space. This is one of the most urgent findings an inspector makes.",
    },
    {
      id: "m06-q5",
      prompt: "An S-trap under a sink is a defect because:",
      options: ["It is too large", "It can siphon dry and let sewer gas into the house", "It is made of plastic", "It is hard to clean"],
      answer: 1,
      explain: "Without a proper vent the S-trap siphons, leaving no water seal. A P-trap with a vent is the fix.",
    },
    {
      id: "m06-q6",
      prompt: "Yellow corrugated stainless steel gas tubing (CSST) must be:",
      options: ["Painted", "Bonded to the electrical grounding system", "Replaced with copper", "Buried"],
      answer: 1,
      explain: "Unbonded CSST has been perforated by lightning-induced arcing. A bonding clamp near the entry is the fix.",
    },
    {
      id: "m06-q7",
      prompt: "Which dryer duct material is a fire finding?",
      options: ["Rigid galvanized metal", "Semi-rigid aluminum", "Foil or vinyl flexible duct", "Any duct longer than four feet"],
      answer: 2,
      explain: "Foil and vinyl collect lint, kink, and burn. Rigid or semi-rigid metal is required.",
    },
    {
      id: "m06-q8",
      prompt: "The house is on a private well. Your report should:",
      options: ["Say nothing; wells are excluded", "Recommend a bacteria and nitrate water test before closing", "Certify the water is safe", "Recommend chlorination"],
      answer: 1,
      explain: "Water quality is outside a visual inspection, and the test is cheap and standard.",
    },
  ],
};
