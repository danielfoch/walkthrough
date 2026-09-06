import type { Module } from "../types";

export const m01: Module = {
  slug: "the-job",
  number: 1,
  title: "The job: what a home inspection is, and isn't",
  summary: "Scope, standards of practice, limitations, ethics, and the liability that follows from each.",
  lessons: [
    {
      slug: "what-an-inspection-is",
      title: "What a home inspection is",
      minutes: 8,
      body: `A home inspection is a visual, non-invasive examination of the readily accessible systems and components of a house, on one day, under the conditions of that day. Every word in that sentence limits what you are promising, and every one of them will matter the first time a client calls you about something you did not find.

Visual means you look. You do not open walls, lift carpet, move furniture, dismantle equipment, or dig. Non-invasive means you leave the house as you found it. Readily accessible means you inspect what you can reach safely without moving stored belongings or removing finishes. One day means you report conditions present at the time; a roof that is fine in September can leak in February and that is not a miss.

## What you are actually selling

Clients think they are buying certainty. What you are selling is a trained pair of eyes and a written record. The report tells them what is wrong, what it means, and what to do about it, so they can decide whether and how to proceed with the purchase. It is a risk-reduction tool, not a warranty.

## The three outputs

Every inspection produces three things: observations (what you saw), interpretations (what it likely means), and recommendations (what the client should do). Keep them separate in your head and in your narration. "There is staining on the ceiling below the bathroom" is an observation. "It is consistent with a leak at the tub overflow" is an interpretation. "Have a plumber run the tub and check the overflow before closing" is a recommendation. A report that blurs the three is a report that will be misread.

## What it is not

It is not a code compliance inspection. Codes change, houses predate them, and you are not the authority having jurisdiction. Use code as background knowledge to recognise hazards, and describe the hazard, not the code section.

It is not an appraisal, a pest inspection, a mould test, a radon test, a sewer scope, or a pool inspection, unless you are licensed for those and have agreed to do them. It is not a prediction of remaining life on anything, although you will estimate.

It is not a pass or fail. Houses do not pass. You describe, the client decides.`,
      keyPoints: [
        "Visual, non-invasive, readily accessible, one day: each word limits the promise.",
        "Separate observation, interpretation, and recommendation in every finding.",
        "Not a code inspection, not a warranty, not a pass/fail.",
      ],
    },
    {
      slug: "standards-of-practice",
      title: "Standards of practice and the pre-inspection agreement",
      minutes: 10,
      body: `A standard of practice is the published list of what an inspection includes and excludes. In North America the two most used are the InterNACHI Residential Standards of Practice and the ASHI Standard of Practice; many states and provinces adopt one, modify it, or write their own. Your jurisdiction's licensing rules usually name which one you inspect under.

The standard does two things for you. It tells you the minimum you must inspect: roof, exterior, structure, electrical, plumbing, heating, cooling, interior, insulation and ventilation, fireplaces, and so on. And it tells you what you are permitted to exclude, which is the more important half.

## What every standard lets you exclude

Cosmetic items. Systems that are shut down or winterised. Anything requiring dismantling. Anything not readily accessible. Underground piping. Sewer lines. Pools and spas. Detached structures beyond a basic look. Alarms and low-voltage systems. Appliances beyond basic operation. Environmental hazards: asbestos, lead, radon, mould. Compliance with codes and regulations. Value, and the cost of repairs.

You may inspect more than the standard requires. You may not inspect less, and you must say clearly what you excluded and why.

## The pre-inspection agreement

Before you inspect, the client signs an agreement that names the standard you follow, lists the exclusions, limits your liability (typically to the fee), and explains that the report is for the named client only. Do this before you arrive, not on the doorstep. An agreement signed after the inspection is worth very little.

The agreement is not a trick. It is the honest statement of what a visual inspection can do, and clients who read it are less likely to be surprised later.

## Conflicts of interest

You do not repair what you inspect. You do not accept referral fees from contractors you recommend. You do not inspect a house you have an interest in buying. You do not inspect for a client you have another relationship with that would compromise your judgement. Most standards say this plainly, and licensing bodies enforce it.`,
      keyPoints: [
        "The standard sets the minimum and, more importantly, the permitted exclusions.",
        "The agreement is signed before the inspection and names the standard and exclusions.",
        "No repairs on what you inspect, no referral fees, no undisclosed interests.",
      ],
      checklist: ["other-01", "other-02"],
    },
    {
      slug: "liability-and-limitations",
      title: "Limitations, liability, and how to say what you couldn't see",
      minutes: 9,
      body: `The findings that generate complaints are rarely the ones you got wrong. They are the ones you did not mention at all: the crawlspace you could not enter, the roof you looked at from the ground, the furnace that was off because the gas was disconnected. If it is not in the report, the client assumes you inspected it and found nothing.

## State every limitation, specifically

Not "some areas were not accessible." Instead: "The crawlspace under the rear addition was not entered. The access hatch in the laundry room was blocked by stored belongings. The crawlspace was viewed from the hatch opening only, for roughly the first four feet." That sentence protects you and tells the client exactly what to do: clear the hatch and have it looked at.

Weather counts. Snow on the roof, frozen ground hiding grading, rain preventing a roof walk, temperatures too low to run the air conditioning. Occupancy counts. A furnished house hides floors, walls, closets, and the inside of every cabinet.

## Utilities off

If the gas, water, or power is off, you cannot test the systems that depend on them. Say so, and recommend the systems be operated before closing, by you on a return visit or by a contractor. Do not turn utilities on yourself: a gas valve that was closed may have been closed for a reason.

## How liability actually works

Most claims are not lawsuits. They are phone calls, then letters, then a demand for the cost of a repair. Your defences are, in order: the report said it; the report said it was not inspected and why; the agreement excluded it; the condition was not visible on the day. Errors and omissions insurance covers the rest, and you carry it from your first paid inspection.

## The two habits that prevent most claims

Photograph everything, including the things that are fine. And narrate your limitations while you are standing in front of them, so they land in the report with the same weight as the defects.`,
      keyPoints: [
        "Complaints come from what you did not mention, not from what you got wrong.",
        "State each limitation specifically: what, where, why, and what to do.",
        "Never turn utilities on. Carry errors and omissions insurance from the first job.",
      ],
      checklist: ["other-01", "other-02", "structure-01"],
    },
  ],
  questions: [
    {
      id: "m01-q1",
      prompt: "A client asks whether the roof will last another ten years. The most accurate answer for a home inspector is:",
      options: [
        "Yes, if it has no visible damage today.",
        "An estimate of remaining life based on visible wear, stated as an opinion, with a recommendation to have a roofer evaluate if they need certainty.",
        "A guarantee, because the inspection includes the roof.",
        "No answer; roofs are excluded from every standard of practice.",
      ],
      answer: 1,
      explain: "Inspectors estimate remaining life from visible wear and say so as an opinion. A guarantee is not something a visual inspection can provide.",
    },
    {
      id: "m01-q2",
      prompt: "Which of the following is NOT typically excluded by a residential standard of practice?",
      options: ["Underground piping", "Cosmetic defects", "The condition of the visible electrical panel interior", "Mould testing"],
      answer: 2,
      explain: "The panel interior, when it can be safely opened, is part of the electrical inspection. Underground piping, cosmetics, and environmental testing are standard exclusions.",
    },
    {
      id: "m01-q3",
      prompt: "The pre-inspection agreement should be signed:",
      options: ["After the inspection, once the client has seen the report", "Before the inspection begins", "Only if the client requests it", "By the seller"],
      answer: 1,
      explain: "It sets expectations and limits liability, which only works if it is agreed before the work is done.",
    },
    {
      id: "m01-q4",
      prompt: "You arrive and the gas is shut off at the meter. You should:",
      options: [
        "Turn it on so you can test the furnace and water heater",
        "Leave it off, report the systems as not tested, and recommend they be operated before closing",
        "Skip the furnace section entirely without comment",
        "Ask the listing agent to turn it on",
      ],
      answer: 1,
      explain: "A closed valve may be closed for a reason. Report the limitation specifically and recommend testing before closing.",
    },
    {
      id: "m01-q5",
      prompt: "\"There is staining on the ceiling below the bathroom\" is an example of:",
      options: ["An interpretation", "A recommendation", "An observation", "A code citation"],
      answer: 2,
      explain: "It describes what was seen. The interpretation is what it likely means; the recommendation is what to do.",
    },
    {
      id: "m01-q6",
      prompt: "An inspector who also runs a roofing company should:",
      options: [
        "Offer the client a discount on repairs found during the inspection",
        "Not perform repairs on houses they have inspected",
        "Only recommend their own company for roof work",
        "Disclose nothing, since roofing is a separate business",
      ],
      answer: 1,
      explain: "Repairing what you inspect is a conflict of interest that most standards and licensing bodies prohibit.",
    },
    {
      id: "m01-q7",
      prompt: "The best way to report an inaccessible crawlspace is:",
      options: [
        "\"Some areas were not accessible.\"",
        "Omit it, since it was not inspected",
        "\"The crawlspace under the rear addition was not entered; the hatch in the laundry room was blocked by stored items. Recommend clearing access and having it inspected before closing.\"",
        "\"Crawlspace: OK.\"",
      ],
      answer: 2,
      explain: "Specific limitations protect the inspector and tell the client exactly what to do next.",
    },
  ],
};
