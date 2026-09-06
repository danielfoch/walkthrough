# Fingerprints

Every site you build with **scroll-craft** gets one row here, appended after it
ships. The registry exists so your next build can prove it is a different page
rather than a re-skin of one you already made.

This file is **yours**. It starts empty on purpose: the gate is about not
repeating *yourself*, so it has nothing to say until you have built something.

The rules and the gate live in the skill's
`references/uniqueness.md`. Short version:

**A new build must differ from EVERY row below on at least 4 of the 6
dimensions.** Four against each row individually, not four on average across the
table. If a planned build fails, change the plan. Never edit a row to make room
for it.

The six dimensions are: **grammar**, **nav treatment**, **hero device**,
**act-sequence shape**, **close pattern**, **signature move**.

Dimension 6 is free, because a signature move is unique by definition. So the
gate really asks for three more out of the remaining five, and a build that
changes only grammar and world will fail it.

---

## The registry

| Build | Grammar | Nav treatment | Hero device | Act-sequence shape | Close pattern | Signature move | World | Port |
|---|---|---|---|---|---|---|---|---|

*(empty: your first build has nothing to clear, so build whatever the interview
points at. From the second onwards, this table is the constraint.)*

---

## What is taken

Add a bullet here whenever a build claims something a later build should avoid
reusing: a grammar, a nav treatment, a close pattern, a signature move, an
act-count-and-length band. The shared columns are what the next build inherits
as a constraint, so writing them down is the whole point.

Nothing is taken yet.

---

## Appending a row

After shipping, add one line to the table and one bullet to **What is taken** if
the build claimed something new. Fill every column. Say what the build shares
with existing rows.

Rows are append-only. A build that has been superseded stays in the table,
because the space it occupies is still occupied.

---

## Worked example

The skill's author kept a registry of twelve builds across eight page grammars.
If you want to see what a filled-in table looks like, and which shapes tend to
collide, read `EXAMPLES.md` in the scroll-craft repository. Treat it as
illustration only: those rows are somebody else's builds and they do **not**
constrain yours.
| `home` (fochfamily.com, Sept 2026) | Chaptered editorial: a printed record of the family business, 1989 to today, in four chapters plus a colophon | Slim running head (wordmark, pages, one label: Contact) plus a margin folio (chapter · the year you stand in) beside a stamping year line | Type-only title page with a contents list and Lake Simcoe drawn as one hairline; no media above the fold | `flow(kinetic) > section(count) > reveal > silence > pin(3.4, bespoke) > flow(parallax) > pin(1.2)`; 7 acts, 10.9vh desktop, zero scrub | Colophon on off-black: the ask as running text with Contact as a link inside the sentence, the complete record, compliance, footer inside the stage; holds | **The year line.** A fixed margin spine scaled 1989 to today stamps each milestone as it passes; at the peak it swings to horizontal, becomes the x-axis of the real Bank of Canada bank-rate chart, the line draws under scroll and the stamped years land on the curve at what money cost; it returns to the margin carrying every stamp | Editorial: cool paper `#EFEFEB`, stone, off-black `#15171A`; red `#B8202E` / `#FF6B62`; Newsreader + Geist; pencil portraits, one real chart, one traced shoreline |
| `daniel` (danielfoch.com at /daniel-foch, Sept 2026) | Split stage: the headline (off-black, Newsreader) beside the series (paper, Geist), held in tension, resolved by scroll | The divider is the chrome: a fixed hairline carrying the two side labels, the chapter name and six ticks; plus the site's slim running head | 50/50 at p=0: a real quoted headline (Newsweek) left, the live policy and mortgage rates with a 24-month sparkline right; the one action visible | `pin(1.6) > flow > pin(1.8) > flow > silence > pin(3.4)`; 6 acts, 10.5vh desktop, zero scrub, no pan/spotlight/magnet/drift | The collapse: the divider travels to the left edge, the series takes the frame, the policy-rate chart draws, and the ask is a real contact form inside the data column; footer inside the stage; holds | **Headlines fall onto the series.** Every dated citation the reader passed lands on the Bank of Canada policy-rate chart at its publication month and the rate in force that day, keeping its outlet label | Data + editorial: paper `#EFF0EC` and off-black `#1B1A1F`; red `#C42E26` / `#F0655A`; Newsreader (headline column only) + Geist; one pencil portrait, real series |
| `walkthrough-home` (walkthrough landing, Sept 2026) | Filmic one-shot, no scrub: one linear argument, felt not navigated | Fixed minimal bar: wordmark, Sign in as text, one button (Create a report), inverting against each ground | A layered still: far plate, an HTML phone mid-recording as the product plane, a masked near plane, kinetic h1 that the phone climbs through; second beat line; no clip | `pin(1.9) > flow(reveal) > silence(flow, 0.6) > pin(3.6, dwell .3) > flow(parallax) > pin(1.4)`; 6 acts, 9.6vh desktop / 10.0vh phone, zero scrub, grounds painted per section | Held plate that greets whole: the price as a fact, one plain button, the rail collapsed into its record, footer inside the stage; no spotlight, no magnet | **The lift.** A fixed transcript rail along the bottom edge is the playhead: timecode, the narration travelling under a caret, a findings count. On the peak the sentence under the caret rises off the rail and becomes a finding card, its photo wiping in, chip and title arriving; three lifts, then the page says "That was you talking." | Documentary phone-video stills. Cold off-black `#0B0D10` / `#111417` / `#08090B`, one paper cut `#F4F2EE`; work-light amber `#F2A93B` / `#8A5A00`; Archivo + Geist |

What this build took, for the next one to avoid: a fixed minimal bar with one button; a layered-still hero with the product as a plane; a fixed bottom rail as playhead; amber on cold off-black; Archivo + Geist.
