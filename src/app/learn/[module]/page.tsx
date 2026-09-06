import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { COURSE, lessonKey, moduleBySlug } from "@/lib/course";
import { loadProgress } from "../progress";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }): Promise<Metadata> {
  const { module: slug } = await params;
  const m = moduleBySlug(slug);
  return { title: m ? `${m.number}. ${m.title}` : "Module" };
}

export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  const m = moduleBySlug(slug);
  if (!m) notFound();
  const progress = await loadProgress();
  const idx = COURSE.findIndex((x) => x.slug === m.slug);
  const prev = COURSE[idx - 1];
  const next = COURSE[idx + 1];

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
      <SiteHeader current="/learn" />
      <nav className="mt-10 text-[12.5px] text-[var(--color-ink-soft)]" aria-label="Breadcrumb">
        <Link href="/learn" className="hover:text-[var(--color-ink)]">Training</Link> <span className="text-[var(--color-ink-faint)]">/</span> Module {m.number}
      </nav>
      <h1 className="mt-3 text-[30px] leading-[1.15] font-semibold tracking-tight text-balance sm:text-[36px]">{m.title}</h1>
      <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-[var(--color-ink-soft)]">{m.summary}</p>

      <ol className="mt-8 divide-y divide-[var(--color-rule)] overflow-hidden rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)]">
        {m.lessons.map((l, i) => {
          const done = progress.completed.has(lessonKey(m.slug, l.slug));
          return (
            <li key={l.slug}>
              <Link href={`/learn/${m.slug}/${l.slug}`} className="flex items-center gap-4 px-5 py-4 transition hover:bg-[var(--color-canvas)]">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${done ? "bg-[var(--color-accent)] text-white" : "bg-[var(--color-rule-soft)] text-[var(--color-ink-soft)]"}`}>
                  {done ? "✓" : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium">{l.title}</span>
                  <span className="block text-[12.5px] text-[var(--color-ink-faint)]">{l.minutes} min read</span>
                </span>
              </Link>
            </li>
          );
        })}
        <li>
          <Link href={`/learn/${m.slug}/quiz`} className="flex items-center gap-4 px-5 py-4 transition hover:bg-[var(--color-canvas)]">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-ink)] text-[11px] font-semibold text-white">?</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium">Module quiz</span>
              <span className="block text-[12.5px] text-[var(--color-ink-faint)]">
                {m.questions.length} questions{progress.quizBest[m.slug] != null ? ` · your best ${progress.quizBest[m.slug]}%` : ""}
              </span>
            </span>
          </Link>
        </li>
      </ol>

      <div className="mt-8 flex justify-between text-[13px]">
        {prev ? <Link href={`/learn/${prev.slug}`} className="text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">← {prev.title}</Link> : <span />}
        {next ? <Link href={`/learn/${next.slug}`} className="text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">{next.title} →</Link> : <Link href="/learn/exam" className="font-medium">Final exam →</Link>}
      </div>
    </div>
  );
}
