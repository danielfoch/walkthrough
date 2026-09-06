import type { Module } from "../types";

export const m11: Module = {
  slug: "narrating-and-reporting",
  number: 11,
  title: "Narrating a walkthrough and writing findings people understand",
  summary: "How to talk while you inspect so the report writes itself, how a finding should read, and how to talk to clients afterwards.",
  lessons: [
    {
      slug: "narrating",
      title: "Narrating a walkthrough",
      minutes: 8,
      body: `When your recording becomes the report, the words you say on site are the report. This lesson is about saying them so that a person, or a system, can turn them into findings without guessing.

## Four things in every callout

Location, component, condition, consequence. "Rear deck. The ledger board is attached with nails. No bolts, no flashing. That's a collapse risk and needs a contractor." Location first so the finding can be placed; component so it can be named; condition so it can be described; consequence and next step so the client knows what to do. If you say all four, the finding writes itself. If you say two, someone has to guess.

## Say the room, every time

"Inside now, in the kitchen." "Main bathroom." "Master bedroom." A stain is meaningless without the room. The route in the Walkthrough app prompts you for this at every stop; if you are not using it, do it anyway.

## Point the camera at what you are describing

The frame that becomes the photo is pulled from the moment you start describing the item. Get the thing in frame, hold still for a beat, and then say it. Describe the drip while the camera is on the drip.

## Say how bad it is, in words

"Safety concern." "This is a major expense." "Minor, but fix it." "Normal wear." "Just so you know." Severity words in the narration become severity in the report. Do not leave it to be inferred.

## Say what you could not do

"I couldn't get into the crawlspace, the hatch is blocked." "I'm not walking this roof, it's wet." "Cooling wasn't tested, it's fifty degrees out." Limitations in the narration become limitations in the report, and they are the sentences that protect you.

## Say the good things

"Foundation looks solid, no cracks of concern." "Panel is modern and clean." A report that only lists problems reads as alarmist, and the client cannot judge the house. Positives belong in the narration.

## Finish with a summary

Before you stop recording, say the three or four things that matter most, what is in good shape, and what the client should do before closing. Say them in order of importance. That summary becomes the top of the report.

## Avoid

Filler ("um, yeah, so"), talking to the agent instead of the recording, describing things off camera, and code citations. Talk to the buyer.`,
      keyPoints: [
        "Every callout: location, component, condition, consequence.",
        "Say the room, point the camera first, say the severity in words, say the limitations.",
        "End with the summary: it becomes the top of the report.",
      ],
      checklist: ["other-01", "other-04"],
    },
    {
      slug: "writing-findings",
      title: "How a finding should read",
      minutes: 8,
      body: `A finding is read by someone who has never owned a house, at the kitchen table, deciding whether to spend a large amount of money. Write for that person.

## The three-part finding

What we found (the observation, plain and factual). What it means (the consequence, in ordinary words, no jargon, no alarm, no false comfort). What to do (who to call, how urgent, what to ask for). Walkthrough's report uses exactly this structure because it is the one clients understand.

## Severity, honestly

Safety: could hurt someone. Major: significant cost or ongoing damage. Minor: a real defect that costs modestly. Maintenance: routine upkeep, not a defect. Observation: context, no action. Do not inflate; a report where everything is red means nothing. Do not deflate; a leaking relief valve is not "maintenance."

## Plain language

"The relief valve is passing water" is inspector-speak. "The safety valve on the water heater is leaking, which means it is either failing or the pressure is too high; a plumber should replace it and check why" is a finding. Decode every trade term the first time you use it.

## Specific, not vague

Not "some deterioration was noted." Instead: "The wood trim under the bay window is soft with rot along its bottom edge, about three feet of it." Where, what, how much.

## Photos

Every finding gets a photo. The photo shows the thing, not the room. When the frame from the video is not clear enough, take a still.

## Recommendations that lead somewhere

"Recommend evaluation by a qualified contractor" is nearly useless. "Have a licensed electrician add GFCI protection to the kitchen counter circuit; this is inexpensive and should be done before move-in" tells the client who, what, when, and roughly how much.

## What to leave out

Code sections. Cost estimates you cannot support. Opinions about the seller. Predictions of failure dates. Anything you did not observe.`,
      keyPoints: [
        "What we found, what it means, what to do. Every finding.",
        "Severity honest in both directions; jargon decoded; location and extent specific.",
        "Recommendations name the trade, the urgency, and the action.",
      ],
    },
    {
      slug: "clients-and-business",
      title: "Clients, agents, and running the business",
      minutes: 7,
      body: `## Before the inspection

Send the agreement and get it signed. Confirm access, utilities on, pets, and whether the client will attend. Tell them how long it takes and that the report follows the same day or the next.

## During

If the client attends, walk them through the big things at the end, not item by item during. Do not editorialise about the house or the price; describe conditions. Do not negotiate for them. Agents may push for softer language; your report is your report.

## After

Deliver the report with a short call or note that names the three most important findings and says what they should do about each. Answer questions. Do not revise findings because someone is unhappy; correct them only if you were wrong.

## When you were wrong

You will miss things. When a client calls, listen, look at your photos and notes, and if you missed it, say so and help them find the right contractor. Most complaints end when the inspector is straightforward. Errors and omissions insurance handles the rest; carry it.

## Pricing and volume

Price by size, age, and distance, not by what the client can afford. A full inspection is a half-day of your time plus the report; price it as such. Ancillary services (radon, sewer scope, thermal) are add-ons with their own fees. Referrals from agents are the main source of work early on; the way to earn them is reports agents' clients understand and that do not fall apart under a contractor's eye.

## Records

Keep every report, every photo, every agreement, and every video for as long as your jurisdiction's limitation period, and longer. Walkthrough stores the video and the report; download your own copies anyway.

## Keep learning

Standards change, materials change, and the houses in your area have their own patterns. Join an association, read the defect databases, and inspect with someone better than you when you can.`,
      keyPoints: [
        "Agreement signed first; big things explained at the end; report the same day.",
        "Correct real errors, never revise for pressure; be straightforward when you miss something.",
        "Keep everything: reports, photos, agreements, video.",
      ],
    },
  ],
  questions: [
    {
      id: "m11-q1",
      prompt: "The four things every narrated callout should include are:",
      options: ["Time, date, weather, and address", "Location, component, condition, and consequence", "Brand, model, serial, and age", "Cost, contractor, deadline, and code section"],
      answer: 1,
      explain: "With all four, a finding can be placed, named, described, and acted on. With fewer, someone has to guess.",
    },
    {
      id: "m11-q2",
      prompt: "When recording a walkthrough, the photo for a finding is best when you:",
      options: ["Describe the item, then point the camera at it", "Get the item in frame, hold still, then describe it", "Film the whole room while talking", "Take photos separately afterwards"],
      answer: 1,
      explain: "The frame is pulled from the moment you begin describing the item. Camera first, then words.",
    },
    {
      id: "m11-q3",
      prompt: "Which finding is written in the recommended three-part structure?",
      options: [
        "\"Water heater: deficient.\"",
        "\"The safety valve on the water heater is dripping. That means it is failing or the pressure is too high, and a stuck valve on an over-pressurised tank is dangerous. Have a plumber replace it and check the system pressure.\"",
        "\"T&P valve passing water per IRC P2804.\"",
        "\"Recommend evaluation by a qualified contractor.\"",
      ],
      answer: 1,
      explain: "What we found, what it means in plain words, what to do and who to call.",
    },
    {
      id: "m11-q4",
      prompt: "A report in which almost every item is marked as a safety hazard:",
      options: ["Protects the inspector", "Is the most thorough approach", "Makes severity meaningless and stops the client acting on the real hazards", "Is required by most standards"],
      answer: 2,
      explain: "Inflated severity is as misleading as deflated severity. The client needs to know what matters most.",
    },
    {
      id: "m11-q5",
      prompt: "An agent asks you to soften a finding about the roof before the report goes to the buyer. You should:",
      options: ["Soften it to keep the referral relationship", "Remove the finding", "Keep the finding as written unless you were factually wrong", "Ask the seller"],
      answer: 2,
      explain: "The report belongs to the client. Correct real errors; never revise under pressure.",
    },
    {
      id: "m11-q6",
      prompt: "Saying \"I couldn't get into the crawlspace, the hatch is blocked\" on the recording is valuable because:",
      options: ["It fills time", "Limitations in the narration become limitations in the report, which protect you and inform the client", "It shifts blame to the seller", "It is required by the app"],
      answer: 1,
      explain: "Unstated limitations are read as 'inspected, nothing found.' Stated ones are the sentences that protect you.",
    },
  ],
};
