import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { GUIDES } from "@/lib/guides";

export const metadata: Metadata = {
  title: "Free home inspector guides",
  description: "Short, practical field guides for home inspectors: narrating a walkthrough, reading a panel, roofs from the eave, moisture meters, decks, and writing for buyers.",
  robots: { index: true, follow: true },
};

export default function GuidesPage() {
  return (
    <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
      <SiteHeader current="/guides" />
      <section className="mt-12">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--color-ink-faint)] uppercase">Free guides</p>
        <h1 className="mt-3 text-[34px] leading-[1.1] font-semibold tracking-tight text-balance sm:text-[44px]">Field guides</h1>
        <p className="mt-5 max-w-2xl text-[16px] leading-relaxed text-[var(--color-ink-soft)]">
          Short and practical. Each one is something an inspector does on site, written so you can read it in the truck.
        </p>
      </section>
      <ul className="mt-10 space-y-3">
        {GUIDES.map((g) => (
          <li key={g.slug}>
            <Link href={`/guides/${g.slug}`} className="block rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5 transition hover:border-[var(--color-ink-faint)]">
              <span className="block text-[16px] font-semibold tracking-tight">{g.title}</span>
              <span className="mt-1 block text-[13.5px] leading-relaxed text-[var(--color-ink-soft)]">{g.summary}</span>
              <span className="mt-2 block text-[12px] text-[var(--color-ink-faint)]">{g.minutes} min read</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-12 text-[13.5px] leading-relaxed text-[var(--color-ink-soft)]">
        Want the whole thing in order? The <Link href="/learn" className="font-medium text-[var(--color-ink)] underline underline-offset-2">free training course</Link> covers
        every system with quizzes and a certificate, and the <Link href="/checklist" className="font-medium text-[var(--color-ink)] underline underline-offset-2">checklist</Link> is
        the field reference.
      </p>
    </div>
  );
}
