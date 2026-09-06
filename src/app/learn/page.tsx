import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { COURSE, COURSE_STATS, EXAM } from "@/lib/course";
import { loadProgress, moduleCompletion } from "./progress";

export const metadata: Metadata = {
  title: "Free home inspector training",
  description:
    "A free, complete home inspector training course: eleven modules, quizzes, a timed final exam, and a certificate you can verify online.",
  robots: { index: true, follow: true },
};
export const dynamic = "force-dynamic";

export default async function LearnPage() {
  const progress = await loadProgress();
  const doneLessons = COURSE.reduce((n, m) => n + moduleCompletion(progress, m.slug).done, 0);

  return (
    <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
      <SiteHeader current="/learn" />

      <section className="mt-12">
        <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--color-ink-faint)] uppercase">Free training</p>
        <h1 className="mt-3 text-[34px] leading-[1.1] font-semibold tracking-tight text-balance sm:text-[44px]">
          Home inspection fundamentals
        </h1>
        <p className="mt-5 max-w-2xl text-[16px] leading-relaxed text-[var(--color-ink-soft)]">
          Everything a new inspector needs to walk a house with confidence: what to look at, what it means, what to
          say, and how to write it up. Eleven modules with a quiz each, a timed final exam, and a certificate with a
          public verification link. No cost, no upsell.
        </p>
        <dl className="mt-7 flex flex-wrap gap-x-10 gap-y-3 text-[13px]">
          <div><dt className="text-[var(--color-ink-faint)]">Modules</dt><dd className="mt-0.5 font-medium tabular-nums">{COURSE_STATS.modules}</dd></div>
          <div><dt className="text-[var(--color-ink-faint)]">Lessons</dt><dd className="mt-0.5 font-medium tabular-nums">{COURSE_STATS.lessons}</dd></div>
          <div><dt className="text-[var(--color-ink-faint)]">Reading time</dt><dd className="mt-0.5 font-medium tabular-nums">about {Math.round(COURSE_STATS.minutes / 60 * 10) / 10} hours</dd></div>
          <div><dt className="text-[var(--color-ink-faint)]">Final exam</dt><dd className="mt-0.5 font-medium tabular-nums">{EXAM.questions} questions · {EXAM.minutes} min · pass at {EXAM.passPercent}%</dd></div>
        </dl>

        {progress.signedIn ? (
          <div className="mt-7 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[14px]">
                <span className="font-medium">{doneLessons} of {COURSE_STATS.lessons} lessons</span>
                <span className="text-[var(--color-ink-soft)]"> complete</span>
                {progress.finalBest != null && <span className="text-[var(--color-ink-soft)]"> · best exam {progress.finalBest}%</span>}
              </p>
              {progress.certificateId ? (
                <Link href={`/certificates/${progress.certificateId}`} className="rounded-lg bg-[var(--color-accent)] px-3.5 py-2 text-[13px] font-medium text-white">View your certificate</Link>
              ) : (
                <Link href="/learn/exam" className="rounded-lg border border-[var(--color-rule)] px-3.5 py-2 text-[13px] font-medium hover:border-[var(--color-ink-faint)]">Take the final exam</Link>
              )}
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--color-rule)]">
              <div className="h-full rounded-full bg-[var(--color-ink)]" style={{ width: `${(doneLessons / COURSE_STATS.lessons) * 100}%` }} />
            </div>
          </div>
        ) : (
          <p className="mt-7 rounded-xl border border-dashed border-[var(--color-rule)] p-4 text-[13.5px] leading-relaxed text-[var(--color-ink-soft)]">
            Read everything without an account. <Link href="/signin?next=/learn" className="font-medium text-[var(--color-ink)] underline underline-offset-2">Sign in</Link> to
            track progress, record quiz scores, and take the final exam for a certificate.
          </p>
        )}
      </section>

      <ol className="mt-12 space-y-3">
        {COURSE.map((m) => {
          const c = moduleCompletion(progress, m.slug);
          const best = progress.quizBest[m.slug];
          return (
            <li key={m.slug}>
              <Link
                href={`/learn/${m.slug}`}
                className="flex gap-5 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5 transition hover:border-[var(--color-ink-faint)]"
              >
                <span className="w-7 shrink-0 pt-0.5 text-[13px] text-[var(--color-ink-faint)] tabular-nums">{String(m.number).padStart(2, "0")}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold tracking-tight">{m.title}</span>
                  <span className="mt-1 block text-[13.5px] leading-relaxed text-[var(--color-ink-soft)]">{m.summary}</span>
                  <span className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[var(--color-ink-faint)]">
                    <span>{m.lessons.length} lessons · {m.lessons.reduce((n, l) => n + l.minutes, 0)} min</span>
                    <span>{m.questions.length} quiz questions</span>
                    {progress.signedIn && c.total > 0 && <span className={c.done === c.total ? "text-[var(--color-accent)]" : ""}>{c.done}/{c.total} read</span>}
                    {best != null && <span>quiz best {best}%</span>}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>

      <section className="mt-12 rounded-2xl bg-[var(--color-ink)] p-6 text-white sm:p-8">
        <h2 className="text-[11px] font-semibold tracking-[0.12em] text-white/50 uppercase">The final exam</h2>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/90">
          {EXAM.questions} questions drawn across every module, {EXAM.minutes} minutes, pass at {EXAM.passPercent}%. Pass and you get a
          certificate with a verification code anyone can check. Up to {EXAM.attemptsPerDay} attempts a day.
        </p>
        <Link href={progress.signedIn ? "/learn/exam" : "/signin?next=/learn/exam"} className="mt-5 inline-block rounded-lg bg-white px-4 py-2.5 text-[14px] font-medium text-[var(--color-ink)]">
          {progress.signedIn ? "Start the exam" : "Sign in to take the exam"}
        </Link>
      </section>

      <footer className="mt-12 text-[12.5px] leading-relaxed text-[var(--color-ink-faint)]">
        This course teaches the fundamentals of residential inspection practice in North America. Completing it and
        passing the exam does not license you to inspect; licensing is set by your state or province, and many
        jurisdictions require approved courses, supervised inspections, and their own exam. Use this to learn the work
        and to prepare.
      </footer>
    </div>
  );
}
