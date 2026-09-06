# BRIEF · walkthrough home · "The lift"

Self-authored under explicit creative delegation. The owner's words (2026-09-05): "site frontend doesn't look that good make it way better, give me some image prompts to send to chatgpt image gen 2 if you need me to improve it then let's redo it using scrollcraft style." Everything below that is not a quotation is an authored decision.

## The eight answers
1. **Vibe:** honest, close, a little dark, quietly confident. References (authored): the first minute of a home-inspection walkthrough video on a phone; a mechanic's inspection sheet with photos clipped to it; the way a courtroom stenographer's transcript scrolls.
2. **Journey, section by section:** the walk (you, phone up, in a basement) → the evening (the typing you do afterwards) → play it back → your sentences become findings with photos, one by one → what the client opens → pay per report, make one.
3. **Energy curve:** quiet open, a flat honest middle, one held moment where the transcript turns into the report, a light clean settle, a plain close.
4. **Feeling, stage by stage, and the one moment:** recognition → fatigue → anticipation → awe → relief → resolve. The moment: a sentence you scrolled past in the transcript lifts off the rail and becomes a finding card with its photo.
5. **The thing no site does:** the page plays your narration back as a transcript, and scrolling is the playhead. Passing a callout turns it into the report, in front of you.
6. **Range:** premium-minimal is not asked for and not used. Documentary: real light, real surfaces, phone-video honesty. Dark grounds because basements are dark; one light ground because a report is a document.
7. **One world or scenes:** scenes. Hard cuts between grounds; no continuous world, no video.
8. **Assets:** nothing photographic yet. The owner will generate stills from prompts (ChatGPT image gen; stills only, no clips). Real assets we own: the product itself (the report and the editor are real components with sample data), the two-minute narrated sample walkthrough used for the end-to-end test, its seven findings.

## What it is, for whom, and the one belief
Walkthrough turns a home inspector's narrated phone video into a client-ready interactive report with photos pulled from the footage. The visitor is a working inspector between jobs. The belief: **"I already say all of this out loud on site. I could stop typing it again at night."** The one action: **Create a report** (the label everywhere; sign-in is the same door).

## Journey beats
1 Recognition (phone up, in the dark, saying what you see) · 2 Fatigue (the evening, the second time you write it) · 3 Anticipation (play it back) · 4 Awe (your sentences become findings with photos) · 5 Relief (what the client opens; nothing goes out until you press publish) · 6 Resolve (pay per report; make one).

## Grammar: filmic one-shot, and why the other seven lost
A single linear argument with one emotional arc, meant to be felt rather than navigated. The burden of proof:
- **Split stage**: the honest fit for "typed vs spoken", but the owner already owns one (`daniel`), and the grammar fixes nav (divider), hero (50/50) and close (collapse), so it cannot clear the gate.
- **Chaptered editorial**: owned by `home`; folio, title page and colophon are grammar-inherent and would fail the gate.
- **Live surface**: tempting (the product running is the argument) but it forbids photography, a hero claim and marketing chrome; the owner asked for imagery and a first-time visitor needs one plain claim.
- **Continuous world**: needs footage. **Rhythmic cutlist**: wrong pulse for a professional tool. **Gallery / catalog**: the visitor is not choosing between options. **Typographic poster**: throws away a product whose output is visual.
What keeps this out of the four-build trap: no scrub anywhere (a layered still hero, not a clip), six acts at 10.7vh (outside the 6–7 at 13.6–13.8 band), grounds painted per section rather than drifted, no tilt rail, no spotlight, no magnet, and the close is a held plate with a plain button, not a magnetic island.

## Feeling curve
| act | feeling | what causes it |
|---|---|---|
| 1 | recognition | the basement, dim, one work light; a phone held up in the frame, recording, a live caption of what the inspector is saying; the headline recedes behind the phone as the planes separate |
| 2 | fatigue | a hard cut to the kitchen table that night: laptop, the same job being written a second time; a wipe brings the photo in beside the plain cost |
| 3 | anticipation | authored silence: off-black, one small line ("Play it back."), and the transcript rail sliding up along the bottom edge with the timecode at 0:00 |
| 4 | awe | the peak: the timecode runs, the transcript travels under the caret, and three sentences lift off the rail in turn and become finding cards, each photo wiping in; the page addresses you once, at the end: "That was you talking." |
| 5 | relief | a hard cut to paper: the client's report, real markup, sorted by urgency with its photos; one line on review-then-publish |
| 6 | resolve | a held plate: the price as a fact, one button, the rail collapsed into its record (7 findings · 7 photos), the footer inside the stage; holds |

## The peak
"It's the site where the sentence you just scrolled past in the transcript lifts up off the rail and turns into a finding with its photo." Act 4 owns the largest span (3.6vh) and the silence before it (act 3, 0.6vh).

## Tell-someone sentence
It's the site where you scroll through an inspector's narration and watch it become the report.

## Signature move: the lift
A fixed transcript rail along the bottom edge (56px desktop, 52px phone) appears in act 3 and stays to the close. Left: the walkthrough timecode, 0:00 to 1:54, mapped to page scroll across acts 3 to 6 (piecewise: it advances only while the transcript is in play). Middle: the narration as one continuous line travelling right-to-left under a fixed caret; scroll is the playhead. Right: a findings count that increments as sentences lift. On the peak, when the playhead reaches a callout, the sentence under the caret is duplicated, and the duplicate travels (transform only, driven from the act's `--sc-p` through three fixed windows) from the rail up into the card slot, where the severity chip, title and the pulled photo (clip-path wipe) arrive around it. Three lifts across the peak; the copy line at the top holds the whole way. At the close the rail collapses into "7 findings · 7 photos" beside the price. Touch works because it is scroll-driven; fine pointers get nothing extra. Reduced motion: the rail shows the full transcript static, the three cards cue in with no travel. The rail publishes `data-sc-verify-state` (timecode, lifted count) so the harness sees the silence act and the flow acts changing.
Distinct from `home`'s year line (a spine that stamps and becomes a chart) and `daniel`'s headlines falling onto a series (citations landing on data): here the moving text is the source material and the destination is the product object.

## Score
| act | beat | device | span | ground | on screen | headline |
|---|---|---|---|---|---|---|
| 1 | the walk | `pin` + `parallax` planes (far plate 0.7x, near masked plane 1.15x, phone 0.9x, copy 1x) + `kinetic` (lines) h1 on a greet cue; second beat line cues at 0.55 | 2.1 | `#0B0D10` | far: the basement mechanical room plate; near: joists and a duct, masked to the top edge; product: an HTML phone, recording, timecode, live caption; the h1 passes behind the phone as it climbs | "Talk through the house. The report writes itself." |
| 2 | the evening | `flow` + `reveal` (up) on the photo; `data-sc-in` stagger on the copy | 1.3 | `#111417` | the kitchen-table photo in its own column, no scrim, copy beside it | "You already wrote this report once. Out loud, standing in front of it." |
| 3 | silence | painted flow act, one greet-form cue, the rail entering | 0.6 | `#08090B` | one line, nothing else | "Play it back." |
| 4 | the lift (peak) | `pin` 3.6, dwell 0.3; bespoke page JS off `--sc-p`; `reveal` on each card photo | 3.6 | `#0B0D10` | a stage with one card slot; the rail below it; a holding line at the top; the "you" line at the end | "Every sentence you said on site. Found, timed, photographed." |
| 5 | the report | `flow` + `parallax` in a media column (cover plate −0.6, the summary card +0.35) + `data-sc-in` | 1.7 | `#F4F2EE` (paper; ink restated) | the real report's top: cover photo, headline, at-a-glance counts, "start here"; one paragraph beside it | "This is what your client opens." |
| 6 | close | `pin` 1.4, hold cues ("0 1 0 0"), footer inside the stage | 1.4 | `#0B0D10` | the price as a fact, one button, the rail's record, the footer | "Pay per report. No subscription." |
Total **10.7vh planned; 9.6vh desktop / 10.0vh phone as measured by the harness. 6 acts, zero scrub.** Device families in order: parallax/kinetic → reveal → (silence) → bespoke pin → parallax → pin. No family twice in a row. Five families plus the bespoke move.

## Nav, hero, close
- Nav: fixed minimal bar. Wordmark, "Sign in" as text, **Create a report** as the one button. Transparent over the hero, ink on paper in act 5 (restated per ground).
- Hero: a layered still, not a clip. Planes at different rates; the product (the phone) between mid and foreground; typography between planes. Phone: portrait crop of the far plate, the type above the phone, the near plane dropped.
- Close: pinned plate that resolves and holds. No spotlight, no magnet.

## World and preamble (reused verbatim in every prompt)
Documentary, phone-video honest. Grounds: cold off-black `#0B0D10`, `#111417`, `#08090B`; paper `#F4F2EE`. Ink bone `#F1EEE8` on dark, `#15171A` on paper. One accent hue, two stops keyed to ground: work-light amber `#F2A93B` on dark, `#8A5A00` on paper. Not red (both prior builds), not cream-and-brass, not teal. Type: Archivo (display, tight) and Geist (text). Two families.

## Mobile
Rail at the bottom edge, 52px, timecode + caret + count; transcript line shorter. Hero: far plate cropped portrait via object-position, the phone at 46vw wide centred low, the h1 above it at `--sc-t-2xl`, the near plane hidden. Peak: card slot fills the width above the rail. Act 5: media column stacks under the copy. Tap targets 44px.

## Reduced motion
Planes static; the h1 and second line fade only; the transcript shows in full; the three finding cards cue in without travel; the report column static. Nothing removed.

## Authored silence
Act 3 is a deliberate empty viewport (0.6vh, one line). The rail's `data-sc-verify-state` changes during it (the rail enters), so the harness should not call it dead; if it does, that is the intended silence.

## Fingerprint row (planned)
grammar filmic one-shot (no scrub) · nav fixed minimal bar, wordmark + Sign in + one button · hero layered still with planes at different rates and an HTML phone between them, kinetic h1 greets · shape pin, flow/reveal, silence, pin, flow/parallax, pin at 10.7vh · close pinned plate with a price fact and a plain button, rail collapsed into its record, holds · signature the lift: transcript rail as playhead, sentences become findings.

Gate against `home`: grammar ✓ nav ✓ hero ✓ shape ✓ close ✓ signature ✓ (6/6). Against `daniel`: grammar ✓ nav ✓ hero ✓ shape ✓ close ✓ signature ✓ (6/6).

## Verification (2026-09-05)
Harness (`scripts/shoot.mjs`, real Chrome) against the production build (`next start`): desktop 1440x900, phone 390x844, reduced motion. All three: no dead scroll, every cue peaks, every cued line clears 4.5:1 at its worst frame. Dev-server runs additionally flagged the footer at 2.18:1 under reduced motion; that was the Next.js dev badge (shadow DOM, unhidable by the harness) and is absent in production.
Fixed during verification: the stages were not pinning (author `position: relative` on the stage elements, the exact failure in devices.md); the h1 needed cue and kinetic on the same node; the rail overprinted (laid out by time only); the lift measured its origin at mount; the close arrived as an empty screen (now greets whole); the bar was bone on paper (now inverts); the reduced-motion peak overflowed the stage (compacted).
Not verified: a real phone (iOS decoder, touch scrolling, Low Power Mode). No clips on this page, so the usual iOS clip failures do not apply, but the rail and lift should be scrolled on a device.
