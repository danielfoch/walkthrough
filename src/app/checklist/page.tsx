import Link from "next/link";
import type { Metadata } from "next";
import { CHECKLIST_STATS, ROUTE, itemsBySection, itemsForStop } from "@/lib/checklist";
import { SeverityChip } from "@/components/report/SeverityChip";
import { ItemCard } from "./ItemCard";

export const metadata: Metadata = {
  title: "The home inspection checklist",
  description:
    "An exhaustive, free home inspection checklist: every system, what to look at, what to say while you record, and the defects worth naming. Printable.",
  robots: { index: true, follow: true },
};

export default async function ChecklistPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  const byRoute = view === "route";
  const sections = itemsBySection();

  return (
    <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
      <header className="no-print flex flex-wrap items-center justify-between gap-4">
        <Link href="/" className="text-[13px] font-semibold tracking-[0.14em] uppercase">Walkthrough</Link>
        <nav className="flex items-center gap-4 text-[13px]">
          <Link href="/learn" className="text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">Training</Link>
          <Link href="/guides" className="text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">Guides</Link>
          <Link href="/dashboard/new" className="rounded-lg bg-[var(--color-ink)] px-3.5 py-2 font-medium text-white">Create a report</Link>
        </nav>
      </header>

      <section className="mt-12">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--color-ink-faint)] uppercase">Free reference</p>
        <h1 className="mt-3 text-[34px] leading-[1.1] font-semibold tracking-tight text-balance sm:text-[44px]">
          The home inspection checklist
        </h1>
        <p className="mt-5 max-w-2xl text-[16px] leading-relaxed text-[var(--color-ink-soft)]">
          Every system a residential inspection covers, what to look at, what to say while you record so the
          report writes itself, and the defects worth naming. This is the same list the Walkthrough app walks
          you through on site. Print it, or use the app and never think about the order again.
        </p>

        <dl className="mt-7 flex flex-wrap gap-x-10 gap-y-3 text-[13px]">
          <div><dt className="text-[var(--color-ink-faint)]">Items</dt><dd className="mt-0.5 font-medium tabular-nums">{CHECKLIST_STATS.items}</dd></div>
          <div><dt className="text-[var(--color-ink-faint)]">Systems</dt><dd className="mt-0.5 font-medium tabular-nums">{CHECKLIST_STATS.sections}</dd></div>
          <div><dt className="text-[var(--color-ink-faint)]">Route stops</dt><dd className="mt-0.5 font-medium tabular-nums">{CHECKLIST_STATS.stops}</dd></div>
          <div><dt className="text-[var(--color-ink-faint)]">Typical time</dt><dd className="mt-0.5 font-medium tabular-nums">about {Math.round(CHECKLIST_STATS.minutes / 60 * 2) / 2} hours</dd></div>
        </dl>

        <div className="no-print mt-8 flex flex-wrap items-center gap-2">
          <Link
            href="/checklist"
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium ${!byRoute ? "bg-[var(--color-ink)] text-white" : "border border-[var(--color-rule)] text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]"}`}
          >
            By system
          </Link>
          <Link
            href="/checklist?view=route"
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium ${byRoute ? "bg-[var(--color-ink)] text-white" : "border border-[var(--color-rule)] text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]"}`}
          >
            In walking order
          </Link>
          <span className="ml-auto text-[12.5px] text-[var(--color-ink-faint)]">Use your browser&apos;s print to save a PDF.</span>
        </div>
      </section>

      {/* Table of contents */}
      <nav className="no-print mt-10 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5" aria-label="Contents">
        <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-ink-faint)] uppercase">
          {byRoute ? "Stops, in order" : "Systems"}
        </p>
        <ol className="mt-3 grid gap-x-8 gap-y-1.5 text-[13.5px] sm:grid-cols-2 lg:grid-cols-3">
          {byRoute
            ? ROUTE.map((s, i) => (
                <li key={s.key} className="flex gap-2.5">
                  <span className="w-5 shrink-0 text-right text-[var(--color-ink-faint)] tabular-nums">{i + 1}</span>
                  <a href={`#stop-${s.key}`} className="text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">{s.label}</a>
                </li>
              ))
            : sections.map((s) => (
                <li key={s.key} className="flex gap-2.5">
                  <a href={`#section-${s.key}`} className="text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">{s.label}</a>
                  <span className="text-[var(--color-ink-faint)] tabular-nums">{s.areas.reduce((n, a) => n + a.items.length, 0)}</span>
                </li>
              ))}
        </ol>
      </nav>

      {byRoute ? (
        <div className="mt-12 space-y-14">
          {ROUTE.map((stop, i) => (
            <section key={stop.key} id={`stop-${stop.key}`} className="scroll-mt-24">
              <div className="flex items-baseline gap-3 border-b border-[var(--color-rule)] pb-3">
                <span className="text-[13px] text-[var(--color-ink-faint)] tabular-nums">{i + 1}</span>
                <div className="min-w-0">
                  <h2 className="text-[20px] font-semibold tracking-tight">
                    {stop.label}
                    {stop.repeatable && <span className="ml-2 text-[12px] font-normal text-[var(--color-ink-faint)]">repeat for each</span>}
                    {stop.optional && <span className="ml-2 text-[12px] font-normal text-[var(--color-ink-faint)]">if present</span>}
                  </h2>
                  <p className="mt-0.5 text-[13px] text-[var(--color-ink-faint)]">{stop.location} · about {stop.minutes} min</p>
                </div>
              </div>
              <p className="mt-4 max-w-2xl text-[14.5px] leading-relaxed text-[var(--color-ink-soft)]">{stop.intro}</p>
              <p className="mt-2 max-w-2xl text-[14px] leading-relaxed italic text-[var(--color-ink)]">Open with: &ldquo;{stop.openWith}&rdquo;</p>
              <div className="mt-5 space-y-3">
                {itemsForStop(stop).map((it) => <ItemCard key={`${stop.key}-${it.id}`} item={it} compact />)}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-12 space-y-14">
          {sections.map((s) => (
            <section key={s.key} id={`section-${s.key}`} className="scroll-mt-24">
              <div className="border-b border-[var(--color-rule)] pb-3">
                <h2 className="text-[20px] font-semibold tracking-tight">{s.label}</h2>
                <p className="mt-0.5 text-[13px] text-[var(--color-ink-faint)]">{s.blurb}</p>
              </div>
              {s.areas.map((a) => (
                <div key={a.area} className="mt-6">
                  <h3 className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-ink-faint)] uppercase">{a.area}</h3>
                  <div className="mt-2.5 space-y-3">
                    {a.items.map((it) => <ItemCard key={it.id} item={it} />)}
                  </div>
                </div>
              ))}
            </section>
          ))}
        </div>
      )}

      <footer className="mt-16 border-t border-[var(--color-rule)] pt-6 text-[12.5px] leading-relaxed text-[var(--color-ink-faint)]">
        <p>
          This checklist reflects common North American residential standards of practice. It is a training and
          field reference, not a standard itself, and it does not replace your jurisdiction&apos;s licensing
          requirements or the standard you have agreed to inspect under.
        </p>
        <p className="mt-2 no-print">
          Severity legend: <SeverityChip severity="safety" size="sm" /> <SeverityChip severity="major" size="sm" />{" "}
          <SeverityChip severity="minor" size="sm" /> <SeverityChip severity="maintenance" size="sm" /> <SeverityChip severity="note" size="sm" />
        </p>
      </footer>
    </div>
  );
}
