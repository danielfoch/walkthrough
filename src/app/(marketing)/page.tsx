import Link from "next/link";
import { Phone } from "@/components/marketing/Phone";
import { Lift } from "@/components/marketing/Lift";
import { TranscriptRail } from "@/components/marketing/TranscriptRail";
import { ReportPeek } from "@/components/marketing/ReportPeek";
import { SAMPLE, timecode } from "@/components/marketing/script";

const CTA = "Create a report";

function price(): string {
  const cents = Number(process.env.REPORT_PRICE_CENTS || 3900);
  const currency = (process.env.REPORT_CURRENCY || "usd").toUpperCase();
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(cents / 100);
}

export default function Home() {
  return (
    <>
      <header className="bar">
        <Link href="/" className="bar__mark">Walkthrough</Link>
        <nav className="bar__nav" aria-label="Site">
          <Link href="/signin" className="bar__link">Sign in</Link>
          <Link href="/dashboard/new" className="btn btn--sm">{CTA}</Link>
        </nav>
      </header>

      <main id="top">
        {/* 1 · THE WALK: a layered still. Planes at different rates, the phone between them. */}
        <section id="walk" className="hero g-dark" data-sc-act="pin" data-sc-span="1.9">
          <div data-sc-stage className="hero__stage">
            <div className="plane plane--far" data-sc-parallax="0.55" aria-hidden="true">
              <picture>
                <source media="(max-width: 860px)" srcSet="/walk/hero-far-m.jpg" width={1024} height={1536} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/walk/hero-far.jpg" alt="" width={1536} height={1024} fetchPriority="high" />
              </picture>
            </div>

            <div className="hero__copy sc-copy">
              {/* cue and kinetic on the same node: the engine reads the split mode off the cue element */}
              <h1 className="sc-display sc-display--xl" data-sc-cue="0 0.64 0 0.14" data-sc-kinetic="lines">
                Talk through the house. The report writes itself.
              </h1>
              <p className="hero__sub" data-sc-cue="0 0.64 0 0.14">
                Record a narrated walkthrough on your phone. Every issue you call out becomes a finding with its photo.
              </p>
              <p className="hero__cta" data-sc-cue="0 0.64 0 0.14">
                <Link href="/dashboard/new" className="btn">{CTA}</Link>
              </p>
            </div>

            <div className="plane plane--phone" data-sc-parallax="-1.8" aria-hidden="true">
              <Phone />
            </div>

            <div className="plane plane--near" data-sc-parallax="-2.2" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/walk/hero-near.jpg" alt="" width={1536} height={1024} />
            </div>

            <p className="hero__beat sc-copy" data-sc-cue="0.6 0.98 0.1 0.02">
              You already say it out loud.<br />Now that&apos;s the report.
            </p>

            <div className="hero__floor" aria-hidden="true" />
          </div>
        </section>

        {/* 2 · THE EVENING: a hard cut, the photo in its own column, the cost named plainly. */}
        <section id="evening" className="evening g-dark2 sc-section" data-sc-act="flow">
          <div className="sc-wrap evening__grid">
            <div className="sc-stack" data-sc-in data-sc-stagger="70">
              <h2 className="sc-display sc-display--lg">You already wrote this report once. Out loud, standing in front of it.</h2>
              <p className="sc-body">
                Most of an inspection is finished by the time you leave the driveway. You named every problem in plain words, with the thing right in front of you. Then you went home, typed it all again, hunted for the photos, and formatted it.
              </p>
            </div>
            <figure className="evening__photo" data-sc-reveal="up" data-sc-reveal-at="0.1 0.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/walk/evening.jpg" alt="A kitchen table at night with a dark laptop screen, paper checklist, and coffee mug" width={1536} height={1024} loading="lazy" />
            </figure>
          </div>
        </section>

        {/* 3 · SILENCE (authored): one line, and the rail enters along the bottom edge. */}
        <section id="silence" className="silence g-void" data-sc-act="flow" aria-label="Play it back">
          <p className="silence__line" data-sc-cue="0.12 0.9 0.2 0.15">Play it back.</p>
        </section>

        {/* 4 · THE LIFT (peak): the transcript becomes the report. */}
        <section id="lift" className="lift g-dark" data-sc-act="pin" data-sc-span="3.6" data-sc-dwell="0.3">
          <div data-sc-stage className="lift__stage">
            <Lift />
          </div>
        </section>

        {/* 5 · THE REPORT: a hard cut to paper. Real markup of the client's page. */}
        <section id="report" className="report g-paper sc-section" data-sc-act="flow">
          <div className="sc-wrap report__grid">
            <div className="sc-stack" data-sc-in data-sc-stagger="70">
              <h2 className="sc-display sc-display--lg">This is what your client opens.</h2>
              <p className="sc-body">
                A password-protected report they can actually read: every finding sorted by how urgent it is, a photo of each one, what it means in plain English, and what to do about it. Trade terms decoded inline. Printable to PDF.
              </p>
              <p className="report__note">
                Nothing goes out until you&apos;ve read it. You get the findings first, fix anything the model got wrong, then press publish. That is the only thing that emails your client.
              </p>
            </div>
            <div className="report__media">
              <ReportPeek />
            </div>
          </div>
        </section>

        {/* 6 · CLOSE: a held plate. The price as a fact, one button, the rail's record, the footer inside the stage. */}
        <section id="close" className="close g-dark" data-sc-act="pin" data-sc-span="1.4">
          <div data-sc-stage className="close__stage">
            <div className="close__inner">
              <p className="close__price" data-sc-cue="0 1 0 0"><b>{price()}</b> per report. No subscription.</p>
              <h2 className="sc-display sc-display--lg" data-sc-cue="0 1 0 0" data-sc-kinetic="lines">
                Record the next one. It writes itself up.
              </h2>
              <div className="close__actions" data-sc-cue="0 1 0 0">
                <Link href="/dashboard/new" className="btn btn--lg">{CTA}</Link>
                <Link href="/signin" className="close__signin">Sign in</Link>
              </div>
              <p className="close__record" data-sc-cue="0 1 0 0">
                The sample above: {SAMPLE.findings} findings, {SAMPLE.findings} photos, from {timecode(SAMPLE.durationSec)} of narration.
              </p>
            </div>
            <footer className="foot" data-sc-cue="0 1 0 0">
              <span className="foot__mark">Walkthrough</span>
              <span className="foot__line">Inspection reports for home inspectors, from a narrated video.</span>
              <span className="foot__links">
                <Link href="/checklist">Checklist</Link>
                <Link href="/learn">Free training</Link>
                <Link href="/guides">Guides</Link>
                <Link href="/signin">Sign in</Link>
                <Link href="/terms">Terms &amp; EULA</Link>
                <Link href="/privacy">Privacy</Link>
              </span>
            </footer>
          </div>
        </section>
      </main>

      <TranscriptRail />
    </>
  );
}
