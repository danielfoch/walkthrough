import type { Module } from "../types";

export const m03: Module = {
  slug: "grounds-decks-and-roofing",
  number: 3,
  title: "Grounds, decks and roofing",
  summary: "Where water goes, the deck details that cause collapses, and how to read a roof from the eave.",
  lessons: [
    {
      slug: "water-and-grading",
      title: "Water: grading, drainage and downspouts",
      minutes: 8,
      body: `Most basement and crawlspace moisture problems are caused outside the house by water that was never sent away from it. Before you look at a single foundation crack, look at where the roof water goes.

## Grade

Soil should fall away from the foundation about six inches over the first six feet. Walk the whole perimeter and note every place it slopes toward the house, has settled into a trough at the wall, or has been built up by planting beds above the original grade. Hard surfaces count too: a patio or driveway pitched toward the house delivers water straight to the foundation.

## Downspouts

Every downspout should discharge at least six feet from the foundation, onto a splash block or into an extension, or into an underground drain that you can confirm is working (water goes in and does not come back up). A downspout that ends at the foundation is the single most common cause of a wet basement, and the cheapest fix in the report.

## Gutters

Sagging runs hold water. Seams leak. Debris and shingle granules block them. Note where gutters are missing over doors and walkways, where ice will form.

## Window wells

Wells need a drain or gravel, a liner that is secured and above grade, and ideally a cover. A well full of leaves is a bathtub against the basement wall.

## Retaining walls

Lean, bulge, and washout at the base. A wall over four feet that is leaning gets a structural recommendation. Look for weep holes; without them water pressure builds behind the wall.

## Vegetation

Branches on the roof, vines on the walls, shrubs against siding, and large trees near the sewer path. All of them are moisture or damage paths, and the sewer one is a recommendation for a camera scope.`,
      keyPoints: [
        "Six inches of fall over six feet; note every place grade runs toward the house.",
        "Downspouts discharging at the foundation are the commonest wet-basement cause and the cheapest fix.",
        "Window wells, retaining walls and vegetation are all water paths.",
      ],
      checklist: ["grounds-01", "grounds-02", "grounds-03", "grounds-05", "grounds-06", "roof-14", "roof-15"],
    },
    {
      slug: "decks",
      title: "Decks: the ledger, the posts, the guards",
      minutes: 9,
      body: `Deck collapses injure people every year, and almost every one starts with the ledger: the board that attaches the deck to the house. This is the one part of a deck you must get underneath to see.

## The ledger

It should be fastened with through-bolts or structural screws in a staggered pattern, into the rim joist of the house, with flashing above it so water cannot get behind. Nails alone will pull out under load. A ledger attached to brick veneer, to a cantilevered floor, or over siding with no flashing is a structural recommendation.

## Posts, beams and footings

Posts should stand on footings, on metal bases that keep the wood off concrete and soil. A post sitting in soil rots at the base. Beams should sit in post caps or on notched posts with bolts, not toe-nailed. Joists should sit in hangers with every nail hole filled, on the beam, not hung from its side with a few nails. Look for rot at every cut end and every place water sits.

## The walking surface

Rot, especially at the ends, popped fasteners, and boards that flex. Stairs with even risers, treads that are secure, and a graspable handrail.

## Guards

Required where the surface is more than thirty inches above grade. At least thirty-six inches high, balusters spaced so a four-inch sphere cannot pass, and firm when you push against them. Most guard failures are at the post connection: a post bolted only through the rim board with no blocking will move.

## How to narrate it

"Rear deck, about four feet above grade. Ledger is attached with nails only, no flashing visible. Posts are on soil. Guard moves when pushed and balusters are about six inches apart." That is a safety finding with three parts, and a contractor knows exactly what to do with it.`,
      keyPoints: [
        "Get under the deck. The ledger attachment is the finding that matters most.",
        "Nails only, no flashing, posts in soil, toe-nailed beams: each is a structural recommendation.",
        "Guards over thirty inches: thirty-six high, four-inch sphere, firm when pushed.",
      ],
      checklist: ["grounds-08", "grounds-09", "grounds-10"],
    },
    {
      slug: "reading-a-roof",
      title: "Reading a roof",
      minutes: 12,
      body: `Say how you inspected it before you say what you found. "From the ladder at the front eave" and "walked" are different inspections, and the report should say which.

## Coverings

Asphalt shingles are most of what you will see. They fail by losing granules (bald patches, granules in the gutters), curling and cupping at the edges, cracking, and losing tabs to wind. Exposed mat means the roof is near the end; curling means it has been baking for years. Architectural shingles last longer than three-tab and hide wear better, so look closely.

Tile and slate crack, slip, and lose ridge mortar; walk neither. Wood shakes split and rot at the butts and grow moss. Metal roofs fail at fasteners (backed out, rusted washers) and at seams. Flat roofs fail by ponding, at seams, and at the terminations where the membrane meets a wall.

## Flashing

Flashing is where roofs leak. Chimneys need step flashing along the sides, counter flashing set into the mortar, an apron at the front, and a cricket behind any chimney wider than about thirty inches. Roofing cement smeared over a joint is a repair that failed, not a flashing. Where a roof meets a wall, look for step flashing and, at the bottom of that run, a kick-out flashing that turns water into the gutter; a missing kick-out rots the wall below it, every time. Plumbing vent boots split after ten to fifteen years. Skylights fail at the curb and, in old units, at the glazing.

## Edges

Drip edge should be present at eaves and rakes and should run into the gutter, not behind it. Missing drip edge is why fascia rots.

## Structure from the outside

Sight along the ridge and down each plane. A dip in the ridge or a sag between rafters is a structure finding to chase in the attic.

## Chimneys

Crown cracked or just a mortar wash, mortar joints eroded, spalling brick, lean, a missing cap, and a flue liner you can see at the top. A masonry chimney is its own small building and fails like one.

## What a client needs to hear

The remaining life estimate, the flashing problems, and where the water goes. "Twenty percent of the roof's life left, two flashing repairs, and add downspout extensions" is a report. A list of forty observations is not.`,
      keyPoints: [
        "State the method first: walked, ladder at eave, ground with binoculars, drone.",
        "Roofs leak at flashing: chimneys, sidewalls (kick-outs), boots, skylights.",
        "Estimate remaining life and say where the water goes; that is what the client needs.",
      ],
      checklist: ["roof-01", "roof-02", "roof-03", "roof-08", "roof-09", "roof-10", "roof-13", "roof-17", "roof-18"],
    },
  ],
  questions: [
    {
      id: "m03-q1",
      prompt: "Grade next to a foundation should fall away roughly:",
      options: ["Six inches over the first six feet", "One inch over the first ten feet", "Two feet over the first two feet", "It should be level for stability"],
      answer: 0,
      explain: "About six inches of fall over six feet keeps surface water moving away from the wall.",
    },
    {
      id: "m03-q2",
      prompt: "The most common cause of a wet basement is:",
      options: ["A cracked foundation", "Downspouts discharging at the foundation", "High water table", "Missing sump pump"],
      answer: 1,
      explain: "Roof water dumped at the wall is the usual culprit, and extensions are the cheapest fix in most reports.",
    },
    {
      id: "m03-q3",
      prompt: "A deck ledger fastened with nails only and no flashing is:",
      options: ["Acceptable if the deck is under thirty inches high", "A cosmetic note", "A safety finding warranting a contractor or engineer", "Normal for decks built before 2000"],
      answer: 2,
      explain: "Ledger failure is the leading cause of deck collapse. Nails pull out under load; missing flashing rots the connection.",
    },
    {
      id: "m03-q4",
      prompt: "Guards are required at a deck edge when the walking surface is more than:",
      options: ["12 inches above grade", "30 inches above grade", "48 inches above grade", "6 feet above grade"],
      answer: 1,
      explain: "Thirty inches is the common threshold; the guard must then be at least thirty-six inches high with balusters passing no four-inch sphere.",
    },
    {
      id: "m03-q5",
      prompt: "Where a sloped roof meets a vertical wall, the flashing at the bottom of the run that diverts water into the gutter is called:",
      options: ["A cricket", "Counter flashing", "A kick-out flashing", "A drip edge"],
      answer: 2,
      explain: "A missing kick-out lets water run down behind the cladding and rot the wall below.",
    },
    {
      id: "m03-q6",
      prompt: "A cricket or saddle is needed behind a chimney that is:",
      options: ["Made of brick", "Wider than about thirty inches", "Taller than the ridge", "On the north slope"],
      answer: 1,
      explain: "A wide chimney dams water on the upslope side; the cricket splits the flow around it.",
    },
    {
      id: "m03-q7",
      prompt: "Roofing cement smeared over a chimney flashing joint indicates:",
      options: ["A properly sealed flashing", "A failed flashing that has been patched", "New construction", "A metal roof"],
      answer: 1,
      explain: "Mastic is a temporary patch, not a flashing. It fails with UV exposure and should be reported.",
    },
    {
      id: "m03-q8",
      prompt: "You see granules bald off the shingles and exposed black mat in several places. The best characterisation is:",
      options: ["Cosmetic wear", "The roof is near the end of its service life", "Hail damage requiring an insurance claim", "Normal for a five-year-old roof"],
      answer: 1,
      explain: "Exposed mat means the protective layer is gone. Remaining life is months to a couple of years, not years.",
    },
  ],
};
