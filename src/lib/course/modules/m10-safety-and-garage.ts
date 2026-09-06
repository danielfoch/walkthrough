import type { Module } from "../types";

export const m10: Module = {
  slug: "life-safety-garages-and-fireplaces",
  number: 10,
  title: "Life safety, garages and fireplaces",
  summary: "The findings that stop people getting hurt: alarms, egress, guards, glazing, garage fire separation, and fireplaces.",
  lessons: [
    {
      slug: "alarms-egress-guards",
      title: "Alarms, egress, guards and glazing",
      minutes: 9,
      body: `These are the findings that matter most and cost least. Every one of them is checked in a sweep at the end, after the systems, so nothing is forgotten.

## Smoke alarms

One inside every bedroom, one outside each sleeping area, one on every level including the basement. Test each with the button. Alarms are replaced at ten years; the date is on the back. Wired alarms should be interconnected so that one sounding sets off all of them. A missing alarm in a bedroom is a safety finding in every report, and the fix is a trip to the hardware store.

## Carbon monoxide alarms

Required outside sleeping areas on every level in any house with fuel-burning appliances, a fireplace, or an attached garage. Most houses need at least one; many have none. Test it.

## Egress

Every bedroom needs a door and a second way out: another exterior door or a window big enough to climb through, with a sill low enough to reach. The usual failure is a basement bedroom with a small high window. Say the room does not meet egress and should not be used as a bedroom until it does. Window wells deeper than about forty-four inches need a ladder. Security bars need a quick release from inside.

## Guards and handrails

Guards where a walking surface is more than thirty inches above the surface below: decks, balconies, landings, open stairs. At least thirty-six inches high (forty-two in some jurisdictions), balusters passing no four-inch sphere, and firm. Handrails on any stair of four or more risers: graspable (you can wrap your fingers around it), continuous, returned to the wall at the ends, and secure. Push every guard. Grab every handrail.

## Safety glazing

Tempered or laminated glass is required in tub and shower enclosures, in doors and beside doors, in windows near the floor, and near stairs. Look for the etched mark in a corner. A plain-glass shower door is a laceration hazard.

## Pools and spas

A barrier with self-closing, self-latching gates, an alarm on doors from the house to the pool, and GFCI on the pump. Say that the pool itself was not inspected unless it was.

## Small things that trap people

A double-keyed deadbolt with no key in it. A basement stair with a duct at head height. A threshold step nobody expects. Windows on upper floors with low sills where small children live.`,
      keyPoints: [
        "Smoke alarm in every bedroom, outside sleeping areas, every level; CO alarms with any combustion or garage.",
        "Basement bedrooms without egress are not bedrooms.",
        "Guards over thirty inches, handrails at four risers, push and grab every one, tempered glass at showers and doors.",
      ],
      checklist: ["safety-01", "safety-02", "safety-03", "safety-04", "safety-05", "safety-06", "safety-07", "safety-08", "interior-05"],
    },
    {
      slug: "garages",
      title: "Garages",
      minutes: 6,
      body: `An attached garage is a room full of gasoline and exhaust attached to the place people sleep. The findings follow from that.

## Fire separation

The wall and ceiling between the garage and the house must be a continuous fire-resistant membrane, usually drywall, with no holes: not for pipes, not for wires, not from a door that was removed. The door into the house must be solid core or fire rated, self-closing (test it), with no pet door, and it must not open into a bedroom.

## The overhead door

Operate it. Springs intact; extension springs need a containment cable so a broken spring does not fly. The opener must reverse when it meets resistance: put a block of wood flat on the floor and close the door on it. Photo-eye sensors must be present, working, and mounted no higher than about six inches off the floor; sensors mounted high or taped together are a common bypass and a finding. Never touch the springs.

## Electrical and fuel appliances

Every outlet GFCI protected. The opener on its own outlet, not an extension cord. A furnace or water heater in the garage needs its burner raised eighteen inches off the floor (gasoline vapours pool low) and protection from being hit by a car.

## Slab and structure

Cracks, heaving, the slab pitched toward the door so spills drain out, and moisture at the wall base. Framing where visible.

## What is stored and what connects

Propane and gasoline inside, a heating register or a return air grille from the house system in the garage, and any duct or opening that could carry exhaust into the living space.

## Detached garages and carports

Same structure and roof checks as the house, plus the electrical feed: proper cable underground or overhead, and a sub-panel with its own ground rod.`,
      keyPoints: [
        "Continuous fire separation, a solid self-closing door, no openings.",
        "Auto-reverse on a block, photo eyes low and working, springs never touched.",
        "GFCI everywhere, burners raised eighteen inches, no house registers in the garage.",
      ],
      checklist: ["garage-01", "garage-02", "garage-03", "garage-04", "garage-05", "garage-06"],
    },
    {
      slug: "fireplaces",
      title: "Fireplaces, chimneys and stoves",
      minutes: 7,
      body: `Say what kind of fireplace it is before anything else, because the rules are different for each.

## Masonry wood-burning

The firebox: cracked or missing firebrick, eroded mortar. The damper: opens, closes, seals; a stuck-open damper is a heat loss, a stuck-closed one is a smoke hazard. The hearth extension: non-combustible, sixteen to twenty inches in front and eight to twelve to the sides depending on the opening size. The lintel: not rusted through. The mantel and trim: clearance from the opening. Look up the flue with a light: creosote glaze, cracked or missing clay liner tiles, debris, nests. The standard recommendation at sale for any wood-burning fireplace is a Level 2 inspection by a certified chimney sweep, and you should make it every time.

## Factory-built (zero clearance)

A metal firebox in a framed chase with a metal flue. Check the listing label, the clearances to the framing, the chase cover outside, and the glass doors. Damage to the refractory panels inside is common.

## Gas

Light it. Flames should be even and mostly blue with yellow tips. On a direct-vent unit the glass is sealed and gets hot enough to burn; a barrier screen is required on newer units. The vent terminates outside with clearances. Ventless units burn room air and put combustion products into the room; they are not permitted in bedrooms in most places, and many inspectors note them as a concern wherever they are.

## Wood and pellet stoves

Clearances to combustibles per the listing (often thirty-six inches unless a shield reduces it), non-combustible floor protection extending the required distance, connector pipe of the right gauge with screws at every joint, a chimney liner sized for the stove, and a door gasket that seals. Insurers commonly require a certificate from a qualified inspector.

## Chimney exterior

Covered in the roof module: crown, mortar, spalling, lean, cap, liner.`,
      keyPoints: [
        "Name the type; each has different rules.",
        "Wood-burning: firebox, damper, hearth, flue with a light, and always recommend a Level 2 sweep inspection.",
        "Gas: light it, glass and barrier screen, venting; ventless units are a concern.",
      ],
      checklist: ["fireplace-01", "fireplace-02", "fireplace-03", "fireplace-04", "fireplace-05", "roof-18", "roofspace-07"],
    },
  ],
  questions: [
    {
      id: "m10-q1",
      prompt: "Smoke alarms are required in all of the following EXCEPT:",
      options: ["Inside every bedroom", "Outside each sleeping area", "On every level including the basement", "Inside the attic"],
      answer: 3,
      explain: "Bedrooms, outside sleeping areas, and every level. Attics are not living space.",
    },
    {
      id: "m10-q2",
      prompt: "A basement bedroom has only a small window forty-eight inches above the floor. You should report:",
      options: ["It is fine because it has a smoke alarm", "The room does not meet egress requirements and should not be used as a bedroom as-is", "Only that the window is small", "Nothing; basements are excluded"],
      answer: 1,
      explain: "A bedroom needs a second way out that a person can use. This one does not have it.",
    },
    {
      id: "m10-q3",
      prompt: "A graspable handrail is required on a stair with at least:",
      options: ["Two risers", "Four risers", "Eight risers", "Any stair, always"],
      answer: 1,
      explain: "Four or more risers is the common threshold. The rail must be graspable, continuous, and secure.",
    },
    {
      id: "m10-q4",
      prompt: "The door between an attached garage and the house should be:",
      options: ["Hollow core with a pet door", "Solid core or fire rated, self-closing, and not opening into a bedroom", "Glazed for light", "Left open for ventilation"],
      answer: 1,
      explain: "The garage is a fire and fume source. The door is part of the separation.",
    },
    {
      id: "m10-q5",
      prompt: "Garage door photo-eye sensors should be mounted:",
      options: ["At eye level", "No higher than about six inches off the floor", "On the ceiling", "Outside the garage"],
      answer: 1,
      explain: "They must detect a small child or pet in the door's path. High-mounted or taped-together sensors are a bypass.",
    },
    {
      id: "m10-q6",
      prompt: "Your standard recommendation at sale for any wood-burning masonry fireplace is:",
      options: ["A new damper", "A Level 2 chimney inspection by a certified sweep", "Converting to gas", "No recommendation if it looks clean"],
      answer: 1,
      explain: "A visual look up the flue cannot see the whole liner. The Level 2 inspection with a camera can.",
    },
    {
      id: "m10-q7",
      prompt: "A tub enclosure with a plain-glass sliding door that has no tempered marking should be reported as:",
      options: ["Cosmetic", "A safety finding: safety glazing is required in tub and shower enclosures", "Acceptable if the glass is thick", "A plumbing issue"],
      answer: 1,
      explain: "Plain glass shatters into shards. Tempered or laminated glass is required where people can fall against it.",
    },
  ],
};
