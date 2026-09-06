import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { COURSE, moduleBySlug } from "@/lib/course";
import { Quiz } from "@/components/learn/Quiz";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }): Promise<Metadata> {
  const { module: slug } = await params;
  const m = moduleBySlug(slug);
  return { title: m ? `Quiz · ${m.title}` : "Quiz" };
}

export default async function QuizPage({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  const m = moduleBySlug(slug);
  if (!m) notFound();
  const idx = COURSE.findIndex((x) => x.slug === m.slug);
  const next = COURSE[idx + 1];

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
      <SiteHeader current="/learn" />
      <nav className="mt-10 text-[12.5px] text-[var(--color-ink-soft)]" aria-label="Breadcrumb">
        <Link href="/learn" className="hover:text-[var(--color-ink)]">Training</Link> <span className="text-[var(--color-ink-faint)]">/</span>{" "}
        <Link href={`/learn/${m.slug}`} className="hover:text-[var(--color-ink)]">{m.number}. {m.title}</Link>{" "}
        <span className="text-[var(--color-ink-faint)]">/</span> Quiz
      </nav>
      <h1 className="mt-3 text-[30px] leading-[1.15] font-semibold tracking-tight">Module {m.number} quiz</h1>
      <p className="mt-2 text-[14px] text-[var(--color-ink-soft)]">
        {m.questions.length} questions. You&apos;ll see the explanation for every answer when you submit. Signed-in learners have their best score recorded.
      </p>

      <Quiz
        moduleSlug={m.slug}
        questions={m.questions.map((q) => ({ id: q.id, prompt: q.prompt, options: q.options }))}
        nextHref={next ? `/learn/${next.slug}` : "/learn/exam"}
        nextLabel={next ? `Next: ${next.title}` : "Take the final exam"}
      />
    </div>
  );
}
