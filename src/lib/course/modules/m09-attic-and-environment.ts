import type { Module } from "../types";

export const m09: Module = {
  slug: "attic-insulation-and-environment",
  number: 9,
  title: "Attic, insulation, ventilation and environmental hazards",
  summary: "What an attic tells you about the roof and the house, insulation and ventilation done right, and the hazards you note but never disturb.",
  lessons: [
    {
      slug: "the-attic",
      title: "The attic",
      minutes: 9,
      body: `The attic is where the roof, the ventilation, the insulation, and the house's moisture history all meet. Go in if it is safe. Step only on framing. Say what you did and what you could not see.

## Access

Where the hatch is, whether the cover is insulated and weatherstripped, whether a pull-down stair is insulated. A hatch is a hole in the thermal envelope.

## Insulation

Identify it: blown cellulose (grey, paper-like), blown fibreglass (pink or white fluff), batts, spray foam, or vermiculite (grey-brown granules that look like mica flakes). Measure the depth in several places. Recommended depth depends on climate; in cold climates about sixteen to twenty inches of blown insulation. Note bare spots, compressed areas, and insulation pushed into the eaves where it blocks the soffit vents.

Vermiculite may contain asbestos. Do not disturb it, do not measure it, say it is present and recommend testing before any work in the attic.

## Ventilation

Intake at the soffits, with baffles holding the insulation back so air can enter, and exhaust at the ridge, gable, or roof vents. Poor ventilation shows itself: dark staining on the underside of the sheathing, frost or wet nails in winter, and a musty smell. A powered attic fan combined with a ridge vent short-circuits the airflow and pulls conditioned air from the house.

## Ducts and exhausts

Every bathroom fan, range hood, and dryer must exit the building. A duct that ends in the attic, or at a soffit that lets air back in, dumps moisture into the insulation. Uninsulated ducts in cold attics condense. Look at where each fan's duct goes; this is the finding most often missed from below.

## The roof from underneath

Stains around penetrations, especially plumbing vents and chimneys. Delaminated sheathing. Daylight. Cut or altered trusses. A sagging ridge. Match every stain to the roof plan you made outside.

## Wiring and equipment

Open junction boxes, knob-and-tube under insulation, recessed lights not rated for insulation contact buried in insulation, and metal flues with insulation piled against them or no fire stop at the ceiling.

## Animals

Droppings, nests, chewed wiring, guano, and the entry points at soffits and gable vents.`,
      keyPoints: [
        "Identify and measure insulation; vermiculite is noted, never disturbed.",
        "Intake, baffles, exhaust; dark sheathing and frost mean it is not working.",
        "Every exhaust duct exits the building; find where each one goes.",
      ],
      checklist: ["roofspace-01", "roofspace-02", "roofspace-03", "roofspace-04", "roofspace-06", "roofspace-07", "roofspace-08", "structure-13", "structure-14"],
    },
    {
      slug: "moisture-and-mould",
      title: "Moisture, mould and indoor air",
      minutes: 8,
      body: `Moisture is behind most of what goes wrong in a house, and mould is the word clients fear. Describe what you see precisely and do not diagnose what you cannot.

## The sources

Bulk water (leaks, grading, flashing), capillary moisture (foundations and slabs wicking from soil), condensation (warm moist air meeting cold surfaces: attic sheathing, windows, uninsulated ducts, basement walls in summer), and occupant moisture (showers, cooking, drying clothes indoors, unvented gas heaters).

## Reading it

A moisture meter answers "wet or dry" for the surface it touches. Efflorescence is the mineral left behind by water that evaporated. Tide marks show how high water has stood. Rust on metal at floor level tells you how often. Delamination and swelling of wood products means it has been wet more than once. A musty smell is mould somewhere, usually behind something.

## Mould

Do not identify mould by sight. Say "mould-like staining" or "microbial growth consistent with mould," describe where and how much, note the moisture source, and recommend evaluation or testing by a qualified professional if the client wants certainty. Most mould findings are solved by fixing the water, not by treating the mould. Small areas on a bathroom ceiling are a ventilation finding; a wall of it in a basement is a water finding.

## Indoor air

Note the sources of combustion in the house (gas appliances, fireplaces, attached garage) and whether carbon monoxide alarms are present. Note unvented gas heaters and ventless fireplaces, which put combustion products into the room by design. Note dryers venting into the house, exhaust fans that do nothing, and a house that feels stale and tight; recommend an HRV if there is none.

## Radon

A naturally occurring radioactive gas from the soil, and a leading cause of lung cancer after smoking. It cannot be seen or smelled. Recommend a test in any area with known risk, especially for houses with basements and finished lower levels. A test takes days; the buyer should start it early.`,
      keyPoints: [
        "Four sources: bulk water, capillary, condensation, occupants. Find which one.",
        "Say 'mould-like'; describe location and extent; fix the water first.",
        "Recommend a radon test where risk is known; it takes days.",
      ],
      checklist: ["structure-03", "roofspace-05", "interior-08", "interior-09"],
    },
    {
      slug: "hazardous-materials",
      title: "Asbestos, lead and other materials you never disturb",
      minutes: 6,
      body: `Your job with hazardous materials is to recognise, note, and not touch. Testing is someone else's job.

## Asbestos

Common in houses built before about 1980: pipe and duct insulation (the white or grey wrap on basement pipes), vermiculite attic insulation, floor tiles (the nine-inch ones especially), the mastic under them, textured ceilings, drywall joint compound, cement siding and roofing, and furnace gaskets. Intact asbestos is not an immediate hazard; disturbed asbestos is. Say "suspect asbestos-containing material" and recommend testing before any renovation.

## Lead

Paint in houses built before 1978 may contain lead. Chipping, peeling, or chalking paint, especially on windows and doors where friction creates dust, is a hazard to children. Lead pipes and lead solder on copper joints in older plumbing. Note, recommend testing, and recommend a lead-safe contractor for any work.

## Urea-formaldehyde foam insulation

A yellowish foam injected into wall cavities in the 1970s. It off-gassed when new and is mostly inert now, but disclosure matters and some lenders ask. Note it if you see it at an outlet or in the attic.

## Buried oil tanks and contaminated soil

An old fill pipe in the yard, a stained area, an odd vent pipe: an abandoned underground oil tank is an environmental liability that can cost more than the house. Recommend a tank search.

## Meth and other contamination

You are not testing for it. If a house shows the signs (chemical smells, staining, unusual ventilation, a history the agent mentions), note what you observed and recommend the buyer investigate.

## How to write it

Location, material, condition, and the recommendation. "Basement: white wrapped insulation on the heating pipes, consistent with asbestos-containing material, intact. Recommend testing before disturbance and a licensed abatement contractor if it is to be removed."`,
      keyPoints: [
        "Recognise, note, do not touch, recommend testing.",
        "Pre-1980 pipe wrap, tiles, textured ceilings and vermiculite: suspect asbestos.",
        "Pre-1978 chipping paint: suspect lead. Old fill pipes: suspect a buried tank.",
      ],
      checklist: ["interior-09", "roofspace-02", "plumbing-14"],
    },
  ],
  questions: [
    {
      id: "m09-q1",
      prompt: "You find grey-brown granular insulation that looks like mica flakes in an attic. You should:",
      options: ["Measure its depth", "Note it as probable vermiculite, do not disturb it, and recommend testing for asbestos", "Recommend adding more insulation on top", "Remove a sample"],
      answer: 1,
      explain: "Vermiculite from certain mines contains asbestos. It is never disturbed during an inspection.",
    },
    {
      id: "m09-q2",
      prompt: "Dark staining on the underside of the north-slope roof sheathing, with no active leak, most often indicates:",
      options: ["A roof leak", "Poor attic ventilation causing condensation", "Termites", "Fire damage"],
      answer: 1,
      explain: "Warm moist air condenses on the cold north sheathing when intake and exhaust ventilation are inadequate.",
    },
    {
      id: "m09-q3",
      prompt: "A bathroom exhaust duct that terminates in the attic:",
      options: ["Is acceptable if the attic is vented", "Dumps moisture into the insulation and must be extended to the exterior", "Is a fire hazard", "Improves attic ventilation"],
      answer: 1,
      explain: "Every exhaust must exit the building. Attic termination wets insulation and feeds mould.",
    },
    {
      id: "m09-q4",
      prompt: "The correct way to describe dark growth on a bathroom ceiling is:",
      options: ["\"Black mould, toxic\"", "\"Mould-like staining consistent with poor ventilation; recommend improving the exhaust fan and cleaning\"", "\"Dirt\"", "\"Paint failure\""],
      answer: 1,
      explain: "Inspectors do not identify mould species. Describe, name the moisture source, and recommend.",
    },
    {
      id: "m09-q5",
      prompt: "Radon is best described as:",
      options: ["A gas from faulty furnaces", "A naturally occurring radioactive soil gas that can only be found by testing", "A mould byproduct", "A refrigerant"],
      answer: 1,
      explain: "It cannot be seen or smelled. Recommend a test in areas with known risk; it takes days.",
    },
    {
      id: "m09-q6",
      prompt: "Intact white wrapped insulation on basement heating pipes in a 1955 house should be reported as:",
      options: ["Fibreglass", "Suspect asbestos-containing material, intact; recommend testing before disturbance", "A fire hazard", "Requiring immediate removal"],
      answer: 1,
      explain: "Intact suspect material is a note and a recommendation, not an emergency. Removal by untrained people creates the hazard.",
    },
    {
      id: "m09-q7",
      prompt: "A powered attic fan installed on a roof that also has a continuous ridge vent will most likely:",
      options: ["Double the ventilation", "Short-circuit airflow through the ridge vent and pull conditioned air from the house", "Reduce ice dams", "Have no effect"],
      answer: 1,
      explain: "The fan draws from the nearest opening, the ridge vent, instead of the soffits, and can depressurise the attic enough to pull house air up.",
    },
  ],
};
