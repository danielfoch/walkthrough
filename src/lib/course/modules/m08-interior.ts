import type { Module } from "../types";

export const m08: Module = {
  slug: "interior-kitchen-and-bath",
  number: 8,
  title: "Interior, kitchen and bathrooms",
  summary: "Reading rooms for water and movement, the kitchen appliance tests, and the bathroom tests that find hidden leaks.",
  lessons: [
    {
      slug: "rooms",
      title: "Reading a room",
      minutes: 8,
      body: `Every room gets the same pass, in the same order, and you say the room name before you start. Ceiling, walls, floor, windows, doors, outlets, lights, then anything specific to the room.

## Ceilings and walls

Water stains: put a moisture meter on every one and say whether it reads wet or dry. Where is it? Below a bathroom, below the roof, at an exterior wall corner, around a window. Cracks: hairline at drywall joints is shrinkage; diagonal from the corners of openings is movement. Sagging drywall or plaster is a safety finding when it is over a bed or a stair. Nail pops and peeling paint are cosmetic unless moisture is the cause.

## Floors

Walk the whole floor. Soft spots near exterior doors and plumbing fixtures. Slope: roll a marble or use a level, and say which way it falls. Cupped hardwood along an exterior wall means moisture from below or outside. Buckled laminate means water. Stained carpet near a wall means water.

## Windows

Open, close, lock, and stay open. Fogged double glazing is a failed seal; a note unless it is widespread. Rot at the interior sill. Condensation staining. Bedroom windows must open fully for egress. Painted-shut windows are a finding in a bedroom and a note elsewhere.

## Doors

Latch, swing, rub. A door that swings on its own is a racked frame or a sloped floor. Note the direction; it matches the floor slope.

## Stairs

Handrail present, graspable, continuous, secure. Guard height and baluster spacing at open sides. Riser heights even, treads secure, headroom, a light switch at top and bottom.

## Finished basements

The finish hides the foundation. Put the meter at the base of every exterior wall, smell for must, look at the carpet at the walls, and note any bedroom without egress and any bathroom without venting. Recommend the permit for the finish.

## Hazards you note but do not test

Vermiculite in an attic or wall cavity, pipe insulation that may be asbestos, textured ceilings in older houses, chipping paint in pre-1978 homes, and radon. Note, do not disturb, recommend testing.`,
      keyPoints: [
        "Same pass in every room, room name first; meter every stain and say wet or dry.",
        "Floor slope and door swing match; cupped or buckled flooring means water.",
        "Bedroom windows must open for egress; finished basements need the meter at every exterior wall.",
      ],
      checklist: ["interior-01", "interior-02", "interior-03", "interior-04", "interior-05", "interior-07", "interior-09"],
    },
    {
      slug: "kitchens",
      title: "Kitchens",
      minutes: 7,
      body: `Kitchens combine water, gas, electricity and heat in one room. Test everything; clients care.

## The sink

Run hot and cold, check the spray, and look under the sink with a light: leaks, corrosion at the shutoffs, a proper P-trap, a dishwasher drain with a high loop or an air gap, and the cabinet floor for old damage.

## The range

Light every burner and confirm the oven heats. A freestanding range needs an anti-tip bracket; check by pulling the top forward gently. Gas ranges need a proper coated flexible connector and a shutoff; an old uncoated brass connector is a known failure. The range hood: does it run, is it ducted outside, and is the filter clean. A recirculating hood over a gas range is worth a note.

## Other appliances

Run the dishwasher through at least a rinse cycle and look for leaks at the door and below; confirm it is fastened to the counter. Refrigerator cooling, ice maker line. Disposal runs without leaking. Built-in microwave heats.

## Electrical

Counter outlets GFCI protected and spaced so no point along the counter is more than two feet from one. Dedicated circuits for the major appliances. A microwave that trips the counter circuit is a shared-circuit finding.

## Surfaces

Counters secure, seams intact, no cracks at the sink cutout, caulk at the backsplash, cabinets fastened to the wall, drawers on track. These are maintenance items; note them briefly.

## Ventilation

Grease on the cabinets above the range, condensation on the window, and no exhaust to the outside: note the room has no ventilation.`,
      keyPoints: [
        "Light every burner, run the dishwasher, look under the sink with a light.",
        "Anti-tip bracket, coated gas connector, GFCI at every counter outlet.",
        "Note the hood: vented or recirculating, filter clean.",
      ],
      checklist: ["kitchen-01", "kitchen-02", "kitchen-03", "kitchen-04", "kitchen-05", "kitchen-06", "kitchen-07", "kitchen-08"],
    },
    {
      slug: "bathrooms",
      title: "Bathrooms",
      minutes: 9,
      body: `Bathrooms produce more leak findings than any other room, and most of them are found by running water for longer than a homeowner ever does.

## The tub and shower

Run the shower for several minutes. Check the diverter (water going both ways means it is worn), the drain speed, and the grout and caulk along the tub line and in the corners. Tap the tiles; loose ones sound hollow and let water behind. Push on the wall at the faucet; softness means the substrate is failing. Fill the tub a few inches and drain it; if you can get below, look for leaks at the overflow and the drain.

## Tiled showers

Plug the drain and fill the pan about an inch. Wait fifteen minutes. Look at the ceiling below. A wet spot means the pan is leaking, which is a major finding because the fix is a rebuild. Check the curb and the door seal.

## The toilet

Flush, confirm it refills and stops. Rock it; movement means the flange bolts are loose or the flange is broken, and the wax seal is probably leaking. Look for staining at the base and a soft floor in front.

## The sink

Faucet, drain speed, stopper, and under the cabinet: trap type, shutoffs, cabinet floor.

## Ventilation

The fan runs and pulls a tissue; it ducts to the outside (check in the attic); a room without a window needs a fan. Mould-like staining on the ceiling is the sign of a fan that is missing or does nothing.

## Electrical

GFCI at every outlet, a fixture over the tub rated for wet locations, no switch reachable from the water.

## Floors and walls

Soft floor near the toilet and tub, lifting vinyl, moisture-damaged walls, and window condensation damage. A meter on the floor at the toilet base is a five-second test that finds a common hidden leak.`,
      keyPoints: [
        "Run the shower long enough to matter; tap tiles; push the wall at the faucet.",
        "Fill a tiled shower pan and wait; a wet ceiling below is a major finding.",
        "Rock the toilet, meter the floor at its base, and confirm the fan actually pulls air to the outside.",
      ],
      checklist: ["bathrooms-01", "bathrooms-02", "bathrooms-03", "bathrooms-04", "bathrooms-05", "bathrooms-06", "bathrooms-07", "bathrooms-08"],
    },
  ],
  questions: [
    {
      id: "m08-q1",
      prompt: "A hardwood floor is cupped along an exterior wall. The most likely cause is:",
      options: ["Sunlight", "Moisture from below or from outside", "Furniture weight", "Normal aging"],
      answer: 1,
      explain: "Cupping is a moisture imbalance across the board. At an exterior wall, look outside for the source.",
    },
    {
      id: "m08-q2",
      prompt: "A bedroom window that is painted shut is:",
      options: ["A cosmetic item", "A safety finding, because the window is the emergency exit", "Only a concern on the ground floor", "Acceptable if there is a smoke alarm"],
      answer: 1,
      explain: "Bedroom windows are egress. If it cannot open, the room has no second way out.",
    },
    {
      id: "m08-q3",
      prompt: "The dishwasher drain hose should have:",
      options: ["A direct connection to the sewer", "A high loop or an air gap", "A filter", "No connection to the sink"],
      answer: 1,
      explain: "The high loop or air gap stops sink waste siphoning back into the dishwasher.",
    },
    {
      id: "m08-q4",
      prompt: "The anti-tip bracket on a freestanding range prevents:",
      options: ["The oven door from opening", "The range tipping forward when weight is put on the open door", "Gas leaks", "Grease fires"],
      answer: 1,
      explain: "A child standing on the open door can tip an unbracketed range. It is a safety finding.",
    },
    {
      id: "m08-q5",
      prompt: "The standard field test for a tiled shower pan is:",
      options: ["Run the shower for one minute", "Plug the drain, fill the pan about an inch, wait, and check below", "Tap the tiles", "Spray the walls with a hose"],
      answer: 1,
      explain: "Only a filled pan puts water against the liner. A wet ceiling below means the pan leaks.",
    },
    {
      id: "m08-q6",
      prompt: "A toilet that rocks side to side suggests:",
      options: ["A loose seat", "Loose flange bolts or a broken flange, with a likely wax seal leak", "A weak flush", "A blocked vent"],
      answer: 1,
      explain: "Movement breaks the wax seal. Check for staining at the base and a soft floor.",
    },
    {
      id: "m08-q7",
      prompt: "Which is the correct way to confirm a bathroom exhaust fan is doing its job?",
      options: ["Listen for it running", "Hold a tissue to the grille to confirm it pulls air, and confirm in the attic that the duct exits the building", "Check the switch", "Ask the seller"],
      answer: 1,
      explain: "A fan that runs but pulls nothing, or ducts into the attic, is a moisture problem waiting to happen.",
    },
  ],
};
