import type { RouteStop } from "./types";

/**
 * The guided route: physical order through a property. The app walks this
 * list; each stop tells the inspector where to stand, what to open with, and
 * which items to cover before moving on. Report order is the section list in
 * domain.ts; this is a different axis on purpose.
 */
export const ROUTE: RouteStop[] = [
  {
    key: "arrive", label: "Arrive", location: "At the curb, facing the house", minutes: 2,
    intro: "Start the recording here. Say the address, the date, the weather, and who is present. Everything you say from now on becomes the report.",
    openWith: "Starting the walkthrough at [address]. It's [weather] and about [temperature]. The house is [occupied or vacant].",
    items: ["other-02"],
  },
  {
    key: "front", label: "Front exterior and grounds", location: "Front yard, then along the front wall", minutes: 6,
    intro: "Work from the street toward the house. Grade, walkways, the front wall, the porch. Then look up.",
    openWith: "Out front. Looking at the grading, the walk, and the front wall first.",
    items: ["grounds-01", "grounds-02", "grounds-04", "grounds-11", "grounds-06", "exterior-01", "exterior-02", "exterior-04", "exterior-05", "exterior-06", "exterior-07", "exterior-08", "exterior-10", "exterior-11", "exterior-13"],
  },
  {
    key: "roof", label: "Roof", location: "Ladder at the eave, or the best vantage point", minutes: 10,
    intro: "Say how you're looking at it before you say what you see. Cover the covering, every flashing, the edges, the chimney, and what you couldn't see.",
    openWith: "Looking at the roof from [the ladder at the front eave / the ground with binoculars / the drone].",
    items: ["roof-01", "roof-02", "roof-03", "roof-04", "roof-05", "roof-06", "roof-07", "roof-08", "roof-09", "roof-10", "roof-11", "roof-12", "roof-13", "roof-14", "roof-15", "roof-16", "roof-17", "roof-18", "roof-19", "roof-20"],
  },
  {
    key: "side-a", label: "Right side", location: "Walking the right side wall, front to back", minutes: 4,
    intro: "Same list as the front, in the same order, so nothing gets skipped: grade, foundation, cladding, openings, penetrations.",
    openWith: "Right side of the house, walking front to back.",
    items: ["grounds-01", "grounds-03", "exterior-02", "exterior-03", "exterior-09", "exterior-10", "exterior-11", "exterior-12", "exterior-14", "plumbing-18", "hvac-08"],
  },
  {
    key: "rear", label: "Rear, deck and patio", location: "Back yard, then under the deck", minutes: 8,
    intro: "Decks are where people get hurt. Get underneath and look at the ledger before you look at anything pretty.",
    openWith: "Back of the house. I'm going to look at the deck attachment first.",
    items: ["grounds-08", "grounds-09", "grounds-10", "grounds-05", "grounds-02", "exterior-02", "exterior-08", "exterior-15", "exterior-14", "roof-15", "safety-06"],
  },
  {
    key: "side-b", label: "Left side", location: "Walking the left side wall, back to front", minutes: 4,
    intro: "Finish the perimeter. Note anything on this side you haven't said yet, including outbuildings.",
    openWith: "Left side, walking back toward the front.",
    items: ["grounds-01", "grounds-03", "exterior-02", "exterior-03", "exterior-09", "exterior-10", "exterior-11", "grounds-07", "plumbing-18"],
  },
  {
    key: "garage", label: "Garage", location: "Inside the garage with the door open", minutes: 6,
    intro: "Door, opener, fire separation, slab, electrical, anything stored that shouldn't be.",
    openWith: "In the garage. Testing the overhead door and the opener first.",
    items: ["garage-01", "garage-02", "garage-03", "garage-04", "garage-05", "garage-06", "electrical-05", "electrical-12", "electrical-15"],
    optional: true,
  },
  {
    key: "entry", label: "Entry, living areas and hallways", location: "Inside the front door, then the main living spaces", minutes: 8,
    intro: "Room by room: walls, ceilings, floors, every window, every door, outlets, lights. Say the room name each time you move.",
    openWith: "Inside now, in the [front hall / living room].",
    items: ["interior-01", "interior-02", "interior-03", "interior-04", "interior-06", "hvac-11", "electrical-08", "electrical-11", "electrical-10", "safety-05", "safety-04", "safety-08", "fireplace-01", "fireplace-02", "fireplace-03", "fireplace-04", "fireplace-05"],
  },
  {
    key: "kitchen", label: "Kitchen", location: "At the sink, then each appliance", minutes: 8,
    intro: "Run water, run every appliance, test every counter outlet, look under the sink with a light.",
    openWith: "In the kitchen. Starting at the sink.",
    items: ["kitchen-01", "kitchen-07", "electrical-09", "kitchen-02", "kitchen-03", "kitchen-04", "kitchen-05", "kitchen-06", "kitchen-08", "plumbing-04", "plumbing-07", "plumbing-15", "interior-01", "interior-03"],
  },
  {
    key: "bathroom", label: "Bathroom", location: "In each bathroom, starting at the tub", minutes: 6, repeatable: true,
    intro: "Fill and drain, run the shower, flush, test the fan and the GFCI. Say which bathroom this is.",
    openWith: "In the [main / ensuite / basement] bathroom.",
    items: ["bathrooms-03", "bathrooms-04", "bathrooms-01", "bathrooms-02", "bathrooms-05", "bathrooms-06", "electrical-13", "bathrooms-07", "plumbing-06", "plumbing-07", "interior-03", "safety-05"],
  },
  {
    key: "bedroom", label: "Bedroom", location: "In each bedroom", minutes: 3, repeatable: true,
    intro: "Egress window, smoke alarm, closet light, outlets, and the usual surfaces. Say which bedroom.",
    openWith: "In the [master / second / third] bedroom.",
    items: ["safety-03", "safety-01", "interior-03", "interior-04", "interior-01", "interior-02", "hvac-11", "electrical-08", "electrical-11", "safety-04"],
  },
  {
    key: "laundry", label: "Laundry", location: "At the washer and dryer", minutes: 4,
    intro: "Hoses, drain, pan, vent duct, and the vent termination you saw outside.",
    openWith: "At the laundry.",
    items: ["bathrooms-08", "plumbing-17", "electrical-09"],
    optional: true,
  },
  {
    key: "panel", label: "Electrical panel", location: "At the main panel, cover on, then off if safe", minutes: 8,
    intro: "Say the brand and size before you open it. If the cover is unsafe to remove, say so and move on.",
    openWith: "At the electrical panel. It's a [brand], [amperage] amp service.",
    items: ["electrical-01", "electrical-02", "electrical-04", "electrical-03", "electrical-06", "electrical-07", "electrical-14", "electrical-16"],
  },
  {
    key: "water-heater", label: "Water heater", location: "At the water heater", minutes: 5,
    intro: "Age, relief valve, venting, connections, and the base. Look for the drip before anything else.",
    openWith: "At the water heater.",
    items: ["plumbing-09", "plumbing-10", "plumbing-11", "plumbing-12", "plumbing-13", "plumbing-14"],
  },
  {
    key: "heating", label: "Furnace, boiler or heat pump", location: "At the heating equipment with the thermostat set to call", minutes: 8,
    intro: "Run a full cycle. Watch the flames when the blower starts. Then the filter, the venting, the ducts, and what's stored around it.",
    openWith: "At the furnace. I've set the thermostat to call for heat.",
    items: ["hvac-01", "hvac-02", "hvac-03", "hvac-04", "hvac-05", "hvac-06", "hvac-07", "hvac-09", "hvac-10", "hvac-12", "hvac-13", "hvac-14"],
  },
  {
    key: "plumbing", label: "Plumbing and main shutoff", location: "At the water service entry, then along the visible piping", minutes: 5,
    intro: "Find the shutoff and say where it is. Name the pipe materials. Follow the drains to the stack and the cleanout.",
    openWith: "At the water main.",
    items: ["plumbing-01", "plumbing-02", "plumbing-03", "plumbing-05", "plumbing-08", "plumbing-16"],
  },
  {
    key: "structure", label: "Foundation and structure", location: "Basement or crawlspace, walking every wall", minutes: 10,
    intro: "Every wall, every crack, every column, every joist you can see. Say whether you entered the crawlspace.",
    openWith: "Looking at the foundation from inside now.",
    items: ["structure-01", "structure-02", "structure-03", "structure-04", "structure-05", "structure-06", "structure-07", "structure-08", "structure-09", "structure-10", "structure-11", "structure-12", "structure-15", "interior-07", "interior-08", "interior-09"],
  },
  {
    key: "attic", label: "Attic", location: "At the attic hatch, then inside if safe", minutes: 8,
    intro: "Insulation depth, ventilation, ducts that end in the attic, the underside of the roof, and any wiring. Step only on framing.",
    openWith: "At the attic access. [I'm going in / I'm looking from the hatch].",
    items: ["roofspace-01", "roofspace-02", "roofspace-03", "roofspace-04", "roofspace-05", "roofspace-06", "roofspace-07", "roofspace-08", "structure-13", "structure-14"],
  },
  {
    key: "safety", label: "Safety sweep", location: "Walking the whole house once more", minutes: 4,
    intro: "Alarms on every level, CO, egress, guards, glazing, and anything you noticed but didn't say.",
    openWith: "Doing a final safety sweep.",
    items: ["safety-01", "safety-02", "safety-03", "safety-04", "safety-05", "safety-07", "safety-08", "interior-05"],
  },
  {
    key: "wrap", label: "Wrap up", location: "Anywhere quiet", minutes: 3,
    intro: "Limitations, then the summary. The summary becomes the top of the report, so say the important things in order.",
    openWith: "To wrap up.",
    items: ["other-01", "other-03", "other-04"],
  },
];
