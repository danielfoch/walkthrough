import type { Module } from "../types";

export const m07: Module = {
  slug: "heating-and-cooling",
  number: 7,
  title: "Heating and cooling",
  summary: "Running the equipment properly, venting and combustion safety, ducts, and the cooling checks that don't damage anything.",
  lessons: [
    {
      slug: "furnaces-and-boilers",
      title: "Furnaces, boilers and combustion safety",
      minutes: 11,
      body: `Heating equipment is where the carbon monoxide findings are. Run it, watch it, and look at every part of the exhaust path.

## Identify it

Gas forced-air furnace: conventional (metal vent), mid-efficiency (metal vent with induced draft), or high-efficiency condensing (PVC vents, condensate drain). Oil furnace. Hot water or steam boiler. Heat pump. Electric. Read the data plate for the manufacture date and the input rating. Typical furnace life is fifteen to twenty-five years; say where this one is.

## Run a full cycle

Set the thermostat to call, and go to the equipment. Listen for delayed ignition (a whump when the burner lights), watch the flames: blue and steady, not yellow, not lifting, and not disturbed when the blower starts. Flame disturbance at blower start can indicate a cracked heat exchanger, which is a carbon monoxide hazard you cannot see; recommend a technician's inspection if there is any sign, and never claim you inspected the heat exchanger. Note short cycling and rumbling.

## The exhaust path

Metal vents rise at a quarter inch per foot, joints screwed, no rust holes, clearance to combustibles, and they connect into a chimney or flue that is in good condition and not shared with a water heater in a way that is orphaned by a high-efficiency furnace. PVC vents slope back toward the furnace, are supported, and terminate outside with distance from windows, doors, and intakes. Check for backdrafting at the draft hood with a smoke pencil.

## Combustion air

A furnace in a closet with a sealed door and no vents is starving for air. Note the source.

## Filter, blower, condensate

A loaded filter is the commonest maintenance finding. The blower compartment should be clean. Condensing furnaces and air conditioners produce water: it should drain through a trap to a proper location, and a condensate pump must run.

## Boilers

Pressure at twelve to twenty psi cold, a relief valve with a discharge pipe, an expansion tank that is not waterlogged, circulators running, radiators heating, and on steam a low-water cutoff. High pressure with a dripping relief valve usually means the expansion tank has failed.

## Clearance and storage

Nothing stored against the equipment, nothing flammable in the room, and the gas shutoff reachable.`,
      keyPoints: [
        "Run a full cycle and watch the flame at blower start; disturbance means a technician, not a diagnosis.",
        "Follow the exhaust from the appliance to the outside; check draft with a smoke pencil.",
        "Filter, condensate, combustion air, clearances: the maintenance findings that prevent the safety ones.",
      ],
      checklist: ["hvac-01", "hvac-02", "hvac-03", "hvac-04", "hvac-05", "hvac-14"],
    },
    {
      slug: "cooling-and-heat-pumps",
      title: "Cooling and heat pumps",
      minutes: 8,
      body: `## When you can run it

Do not run an air conditioner or a heat pump in cooling mode when the outdoor temperature is below about 65°F (18°C); the compressor can be damaged and the manufacturer says so. Report it as not tested and why.

## What to check

The outdoor unit: data plate date, level, clearance for airflow, fins undamaged, the disconnect present, the suction line insulated all the way in, and no oil stains at the fittings. Run it and measure the temperature difference between the return and a supply register; fourteen to twenty degrees is normal, less suggests low refrigerant or airflow problems. Listen to the compressor.

## The indoor side

The evaporator coil is usually in the furnace plenum or an air handler. Look for the condensate drain: a trap, a proper termination, and, when the coil is above living space, a secondary drain pan with a float switch that shuts the system off before the pan overflows. Water stains on the furnace top or ceiling below mean the primary drain has clogged before.

## Heat pumps

Same outdoor unit, but it heats too. Test in heat mode when cold, confirm the backup electric heat engages, and check the defrost cycle if it is frosty. Ductless mini-splits: each head has a filter and a condensate drain; the line set insulation deteriorates outside and should be intact.

## Ductwork

Supply and return ducts connected, sealed at joints, and insulated in unconditioned space. Flex duct not crushed or kinked. No return air pulled from a garage or a furnace room. Panned joist returns should not have wiring or plumbing in them. Feel every register with the system running; a room with no airflow has a disconnected duct somewhere.

## Thermostats and humidifiers

The thermostat works in both modes and is not on an exterior wall or in the sun. A humidifier on the furnace needs a fresh pad and an unblocked drain; scaled, mouldy pads are common.`,
      keyPoints: [
        "No cooling test below about 65°F; report it as not tested.",
        "Fourteen to twenty degrees across the coil; a secondary pan and float switch above living space.",
        "Feel every register; a dead room is a disconnected duct.",
      ],
      checklist: ["hvac-06", "hvac-08", "hvac-09", "hvac-10", "hvac-11", "hvac-12", "hvac-13"],
    },
    {
      slug: "electric-and-other",
      title: "Electric, radiant, and ventilation equipment",
      minutes: 5,
      body: `## Electric baseboards and wall heaters

Turn each one on and confirm it heats. Look for furniture, drapes, or bedding against them, damaged covers, and wiring that is loose at the unit. Baseboards are simple; the finding is usually what is touching them.

## Radiant floors

Electric or hydronic radiant is mostly invisible. Confirm the zones warm, ask for the installation documentation, and note that the system was not evaluated beyond operation.

## Heat recovery ventilators

Newer, tight houses have an HRV or ERV in the basement. It should run, the filters and core should be clean, the condensate should drain, and the intake and exhaust outside should be separated. Homeowners rarely maintain them; a clogged core is the usual finding.

## Whole-house and attic fans

A whole-house fan needs an insulated cover in winter. A powered attic fan fighting a ridge vent pulls conditioned air out of the house through the ceiling; note the combination.

## Wood and pellet stoves

These are heating appliances and the safety rules are in the fireplace lesson: clearances, floor protection, connector pipe, and liner. Insurers often require a certificate of inspection.`,
      keyPoints: [
        "Baseboards: does it heat, and what is touching it.",
        "HRVs and ERVs are usually neglected; a clogged core is common.",
        "Wood stoves are heating appliances: clearances and venting matter.",
      ],
      checklist: ["hvac-07", "hvac-13", "fireplace-05"],
    },
  ],
  questions: [
    {
      id: "m07-q1",
      prompt: "You should not run an air conditioner for testing when the outdoor temperature is below about:",
      options: ["32°F (0°C)", "50°F (10°C)", "65°F (18°C)", "80°F (27°C)"],
      answer: 2,
      explain: "Below about 65°F the compressor can be damaged. Report cooling as not tested.",
    },
    {
      id: "m07-q2",
      prompt: "The flame on a gas furnace lifts and wavers when the blower starts. The correct response is:",
      options: ["Note it as normal", "Recommend a technician evaluate for a possible cracked heat exchanger", "Turn the furnace off and leave", "Clean the burners"],
      answer: 1,
      explain: "Flame disturbance at blower start is a classic sign of a heat exchanger crack, a CO hazard that a visual inspection cannot confirm.",
    },
    {
      id: "m07-q3",
      prompt: "A normal temperature difference between return air and supply air on a running air conditioner is about:",
      options: ["2 to 5 degrees", "14 to 20 degrees", "30 to 40 degrees", "50 degrees or more"],
      answer: 1,
      explain: "Less than fourteen suggests low refrigerant or airflow problems.",
    },
    {
      id: "m07-q4",
      prompt: "An evaporator coil installed in an attic above living space should have:",
      options: ["A humidifier", "A secondary drain pan with a float switch", "An extra filter", "A second compressor"],
      answer: 1,
      explain: "When the primary condensate drain clogs, the pan and float switch stop water coming through the ceiling.",
    },
    {
      id: "m07-q5",
      prompt: "A return air grille located in an attached garage is:",
      options: ["Acceptable if the garage is heated", "A defect: it can pull carbon monoxide and fumes into the house", "Efficient", "Required by code"],
      answer: 1,
      explain: "Return air must never come from a garage, a furnace room with combustion appliances, or similar spaces.",
    },
    {
      id: "m07-q6",
      prompt: "A hot water boiler reads 28 psi cold and the relief valve has been dripping. The most likely cause is:",
      options: ["Low water", "A waterlogged expansion tank", "A dirty filter", "A thermostat fault"],
      answer: 1,
      explain: "Without a working expansion tank, heated water has nowhere to expand, pressure climbs, and the relief valve opens.",
    },
    {
      id: "m07-q7",
      prompt: "PVC venting on a high-efficiency furnace should:",
      options: ["Slope away from the furnace", "Slope back toward the furnace so condensate drains, and be supported", "Be painted", "Terminate in the attic"],
      answer: 1,
      explain: "Condensing furnaces produce acidic water in the vent; it must drain back to the furnace's condensate system.",
    },
  ],
};
