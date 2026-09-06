import type { Module } from "../types";

export const m04: Module = {
  slug: "exterior-and-structure",
  number: 4,
  title: "Exterior cladding, foundations and structure",
  summary: "How each cladding fails, how to read foundation cracks, and how to tell shrinkage from movement.",
  lessons: [
    {
      slug: "cladding",
      title: "Cladding: how each one fails",
      minutes: 10,
      body: `Name the cladding on each wall before you describe it, because the same symptom means different things on different materials.

## Vinyl and aluminum

Cracks and holes from impact, panels unlocked and loose, warping from heat (a barbecue too close), and siding run into soil with no clearance. Vinyl is a rain screen: it is supposed to let water behind it and out the bottom, so a sealed bottom edge is worse than an open one.

## Wood

Rot, especially at the bottom of trim boards, corner boards, window sills, and where siding meets a roof. Probe suspect wood; paint hides rot until it does not. Peeling paint exposing bare wood is a maintenance finding that becomes a rot finding in a few seasons.

## Fibre cement

Durable, but it cracks at over-driven nails and at the ends, and the butt joints need flashing or sealant. Look at the bottom course for damage from lawn equipment.

## Brick and stone veneer

Veneer is a skin, not a structure. It needs weep holes at the bottom and above openings, and flashing behind those weeps. Step cracking following mortar joints usually means movement in the foundation or the lintel below. Spalling (faces popping off) is freeze damage in soft brick. Efflorescence, the white powder, is moisture moving through.

## Stucco and EIFS

Traditional stucco cracks and stains below windows when there is no flashing. EIFS (foam-backed synthetic stucco) is a known problem cladding: it traps water against the sheathing when the details are wrong, and the damage is invisible until it is severe. If you see EIFS with any staining, soft spots, or missing sealant, recommend a specialist with a moisture probe. Stucco that runs below grade wicks water into the wall.

## The details that matter on every cladding

Clearance from soil (six inches) and from hard surfaces (two inches). Head flashing above windows and doors. Sealant at joints, and whether sealant is doing the job flashing should be doing. Penetrations sealed. And the transitions: where one cladding meets another is where the flashing was forgotten.`,
      keyPoints: [
        "Name the cladding first; the same symptom means different things on different materials.",
        "Veneer needs weeps and flashing; EIFS with any moisture sign needs a specialist.",
        "Clearance, head flashing, sealant, and transitions are the details on every wall.",
      ],
      checklist: ["exterior-01", "exterior-02", "exterior-03", "exterior-04", "exterior-05", "exterior-06", "exterior-11"],
    },
    {
      slug: "reading-cracks",
      title: "Reading foundation cracks",
      minutes: 10,
      body: `A crack is information. Record its location, direction, width, whether the two sides are displaced, whether it is wet, and whether it has been repaired. Then decide what it is telling you.

## Vertical hairline cracks in poured concrete

Common, usually shrinkage from curing, often near the middle of long walls or at corners of openings. If they are not displaced, not wider than about an eighth of an inch, and not wet, they are a note. If they are wet, they need sealing.

## Diagonal cracks

Often settlement: one part of the foundation moved more than another. Wider at one end than the other. Look at what is above (a window corner) and below (a downspout, a tree, a change in soil). Displacement or width over a quarter inch earns a structural recommendation.

## Horizontal cracks

The serious ones, especially in concrete block. A horizontal crack a third of the way up a block wall, often with inward bowing, means soil and water pressure are pushing the wall in. Measure the bow with a string line. Any horizontal crack with bowing is an engineer recommendation, not a monitor recommendation.

## Stepped cracks in block or brick

Follow the mortar joints in a staircase pattern. Settlement or heaving. Small and old, a note; wide, displaced, or with matching cracks inside, structural.

## Prior repairs

Epoxy or urethane injection, carbon fibre straps, steel braces, helical piers. They tell you the problem existed; they do not tell you it stopped. Recommend the client obtain the repair records and any warranty.

## Moisture

Efflorescence, tide marks, staining at the base, damp soil, rust at the base of steel columns, and a sump. Say whether it is active or historical. "Efflorescence along the east wall, dry today" is honest and useful.

## The words to use

Describe, then interpret, then recommend. "Horizontal crack in the north block wall about three feet up, running its full length, wall bows inward about one inch at mid-span. Consistent with lateral soil pressure. Recommend evaluation by a structural engineer before closing." Never write "monitor" for a horizontal crack.`,
      keyPoints: [
        "Record location, direction, width, displacement, moisture, and repairs for every crack.",
        "Vertical hairline: usually shrinkage. Diagonal: settlement. Horizontal with bowing: pressure, engineer.",
        "Prior repairs prove a problem existed, not that it stopped.",
      ],
      checklist: ["exterior-10", "structure-02", "structure-03", "structure-04"],
    },
    {
      slug: "framing-and-movement",
      title: "Framing, and telling shrinkage from movement",
      minutes: 9,
      body: `Most of the structure is hidden. You read it through what is exposed in basements, crawlspaces, and attics, and through the symptoms it produces upstairs.

## Floor framing

Joists cut or notched for pipes and ducts, especially near the ends and in the middle third where the load is. Over-bored holes. Beams sagging. Columns out of plumb or standing on nothing but the slab. Temporary adjustable jack posts left in place as permanent supports. Rot at the sill plate and rim joist where water came in. Delaminated subfloor under bathrooms.

## Bearing walls

When a wall between the kitchen and the living room has been removed, ask what replaced it. A beam that is visibly sagging, doors upstairs that stick, and a floor that dips above the opening are the signs of an undersized header. Recommend the permit and, if there is deflection, an engineer.

## Roof framing

In the attic: cut or altered trusses (a truss is an engineered assembly; cutting any member destroys it), cracked rafters, a sagging ridge, missing purlins and braces, and sheathing that is stained or delaminated.

## Shrinkage versus movement

New houses crack as the lumber dries: hairline cracks at drywall joints, nail pops, small gaps at trim. That is shrinkage, and it stops after a year or two. Movement produces diagonal cracks at the corners of openings, doors that bind or swing on their own, floors out of level, gaps at baseboards that widen over time, and cracks that reopen after being patched. Movement matches something outside: a foundation crack, a downspout, a tree, an addition.

## Saying it

"Diagonal cracks at the upper corners of the north-wall windows, floor slopes toward that wall, and the foundation crack outside is at the same corner. These are consistent with settlement at the northeast corner. Recommend a structural engineer." Three symptoms that agree are worth more than any one of them.`,
      keyPoints: [
        "Cut joists, sagging beams, temporary posts, and rot at the sill are the basement findings.",
        "Never accept a cut truss. Recommend an engineer.",
        "Shrinkage stops; movement matches something outside and keeps going.",
      ],
      checklist: ["structure-08", "structure-09", "structure-11", "structure-12", "structure-13"],
    },
  ],
  questions: [
    {
      id: "m04-q1",
      prompt: "Brick veneer must have which detail at the bottom course?",
      options: ["A drip edge", "Weep holes with flashing behind them", "A vapour barrier", "Sealant along the whole joint"],
      answer: 1,
      explain: "Veneer is a rain screen. Water that gets behind it must be able to drain out at the weeps.",
    },
    {
      id: "m04-q2",
      prompt: "A horizontal crack one third of the way up a concrete block basement wall, with the wall bowing inward, most likely indicates:",
      options: ["Normal shrinkage", "Lateral soil and water pressure; recommend a structural engineer", "A plumbing leak", "Settlement of the footing"],
      answer: 1,
      explain: "Horizontal cracking with bowing is the classic sign of a wall being pushed in. It is never a 'monitor' item.",
    },
    {
      id: "m04-q3",
      prompt: "Which cladding should prompt a specialist moisture evaluation at the first sign of staining or soft spots?",
      options: ["Vinyl", "Fibre cement", "EIFS (synthetic stucco)", "Aluminum"],
      answer: 2,
      explain: "EIFS traps water against the sheathing when details are wrong, and the damage is hidden until severe.",
    },
    {
      id: "m04-q4",
      prompt: "A truss in the attic has had its bottom chord cut to fit an attic ladder. You should:",
      options: ["Note it as cosmetic", "Report it as a structural defect and recommend an engineer", "Ignore it if the roof is not sagging", "Recommend the homeowner add a brace"],
      answer: 1,
      explain: "A truss is an engineered assembly. Any cut member compromises the whole truss.",
    },
    {
      id: "m04-q5",
      prompt: "Which pattern is most consistent with ongoing structural movement rather than lumber shrinkage?",
      options: [
        "Hairline cracks at drywall seams in a two-year-old house",
        "Nail pops in a ceiling",
        "Diagonal cracks at window corners with a floor that slopes toward the same wall",
        "A small gap between baseboard and a new hardwood floor",
      ],
      answer: 2,
      explain: "Diagonal cracks at openings plus a sloping floor that agree with each other point to movement, especially if a foundation crack outside matches.",
    },
    {
      id: "m04-q6",
      prompt: "Epoxy injection repairs on several foundation cracks tell you:",
      options: ["The foundation is now sound", "A problem existed; obtain the repair records and warranty", "The cracks were cosmetic", "The house has been underpinned"],
      answer: 1,
      explain: "Repairs prove the history, not the outcome. The records show what was done and whether it is warranted.",
    },
    {
      id: "m04-q7",
      prompt: "The required clearance between soil and the bottom of most claddings is about:",
      options: ["Six inches", "One inch", "Two feet", "There is no requirement"],
      answer: 0,
      explain: "Six inches to soil (and about two inches to hard surfaces) keeps splash and wicking away from the wall.",
    },
  ],
};
