import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { Prose } from "@/components/Prose";
import { COURSE, lessonBySlug, lessonKey } from "@/lib/course";
import { item } from "@/lib/checklist";
import { loadProgress } from "../../progress";
import { MarkComplete } from "./MarkComplete";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ module: string; lesson: string }> }): Promise<Metadata> {
  const { module: m, lesson: l } = await params;
  const found = lessonBySlug(m, l);
  return { title: found ? found.lesson.title : "Lesson" };
}

export default async function LessonPage({ params }: { params: Promise<{ module: string; lesson: string }> }) {
  const { module: mSlug, lesson: lSlug } = await params;
  const found = lessonBySlug(mSlug, lSlug);
  if (!found) notFound();
  const { module: m, lesson: l, index } = found;
  const progress = await loadProgress();
  const done = progress.completed.has(lessonKey(m.slug, l.slug));

  const nextLesson = m.lessons[index + 1];
  const nextHref = nextLesson ? `/learn/${m.slug}/${nextLesson.slug}` : `/learn/${m.slug}/quiz`;
  const nextLabel = nextLesson ? nextLesson.title : "Module quiz";
  const prevLesson = m.lessons[index - 1];
  const moduleIdx = COURSE.findIndex((x) => x.slug === m.slug);

  const refs = (l.checklist ?? []).map((id) => { try { return item(id); } catch { return null; } }).filter(Boolean);

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
      <SiteHeader current="/learn" />
      <nav className="mt-10 text-[12.5px] text-[var(--color-ink-soft)]" aria-label="Breadcrumb">
        <Link href="/learn" className="hover:text-[var(--color-ink)]">Training</Link> <span className="text-[var(--color-ink-faint)]">/</span>{" "}
        <Link href={`/learn/${m.slug}`} className="hover:text-[var(--color-ink)]">{m.number}. {m.title}</Link>{" "}
        <span className="text-[var(--color-ink-faint)]">/</span> Lesson {index + 1} of {m.lessons.length}
      </nav>

      <article className="mt-3">
        <h1 className="text-[30px] leading-[1.15] font-semibold tracking-tight text-balance sm:text-[36px]">{l.title}</h1>
        <p className="mt-2 text-[13px] text-[var(--color-ink-faint)]">{l.minutes} min read</p>

        <Prose body={l.body} />

        <aside className="mt-10 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-ink-faint)] uppercase">Remember</p>
          <ul className="mt-2.5 space-y-2">
            {l.keyPoints.map((k) => (
              <li key={k} className="flex gap-2.5 text-[14.5px] leading-relaxed">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-accent)]" aria-hidden />
                <span>{k}</span>
              </li>
            ))}
          </ul>
        </aside>

        {refs.length > 0 && (
          <aside className="mt-5 rounded-xl border border-[var(--color-rule)] p-5">
            <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-ink-faint)] uppercase">On the checklist</p>
            <ul className="mt-2.5 flex flex-wrap gap-1.5">
              {refs.map((r) => (
                <li key={r!.id}>
                  <Link href={`/checklist#item-${r!.id}`} className="inline-block rounded-md border border-[var(--color-rule)] px-2 py-1 text-[12.5px] text-[var(--color-ink-soft)] hover:border-[var(--color-ink-faint)] hover:text-[var(--color-ink)]">
                    {r!.title}
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </article>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--color-rule)] pt-6">
        <div className="text-[13px]">
          {prevLesson ? <Link href={`/learn/${m.slug}/${prevLesson.slug}`} className="text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">← {prevLesson.title}</Link> : moduleIdx > 0 ? <Link href={`/learn/${COURSE[moduleIdx - 1].slug}`} className="text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">← Previous module</Link> : null}
        </div>
        <div className="flex items-center gap-3">
          <MarkComplete moduleSlug={m.slug} lessonSlug={l.slug} done={done} signedIn={progress.signedIn} />
          <Link href={nextHref} className="rounded-lg bg-[var(--color-ink)] px-4 py-2 text-[13.5px] font-medium text-white">
            {nextLabel} →
          </Link>
        </div>
      </div>
    </div>
  );
}
