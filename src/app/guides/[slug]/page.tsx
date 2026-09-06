import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { Prose } from "@/components/Prose";
import { GUIDES, guideBySlug } from "@/lib/guides";

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const g = guideBySlug(slug);
  return g ? { title: g.title, description: g.summary } : { title: "Guide" };
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = guideBySlug(slug);
  if (!g) notFound();
  const idx = GUIDES.findIndex((x) => x.slug === g.slug);
  const next = GUIDES[(idx + 1) % GUIDES.length];

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
      <SiteHeader current="/guides" />
      <nav className="mt-10 text-[12.5px] text-[var(--color-ink-soft)]" aria-label="Breadcrumb">
        <Link href="/guides" className="hover:text-[var(--color-ink)]">Guides</Link> <span className="text-[var(--color-ink-faint)]">/</span> {g.minutes} min read
      </nav>
      <article className="mt-3">
        <h1 className="text-[30px] leading-[1.15] font-semibold tracking-tight text-balance sm:text-[38px]">{g.title}</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-[var(--color-ink-soft)]">{g.summary}</p>
        <Prose body={g.body} />
      </article>
      {g.related?.length ? (
        <aside className="mt-10 rounded-xl border border-[var(--color-rule)] p-5">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-ink-faint)] uppercase">Go deeper</p>
          <ul className="mt-2.5 space-y-1.5 text-[14px]">
            {g.related.map((r) => (
              <li key={r.href}><Link href={r.href} className="text-[var(--color-ink)] underline underline-offset-2">{r.label}</Link></li>
            ))}
          </ul>
        </aside>
      ) : null}
      <div className="mt-10 border-t border-[var(--color-rule)] pt-6 text-[13.5px]">
        <Link href={`/guides/${next.slug}`} className="text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">Next guide: {next.title} →</Link>
      </div>
    </div>
  );
}
