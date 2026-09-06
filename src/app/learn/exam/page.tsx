import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/SiteHeader";
import { EXAM, COURSE_STATS } from "@/lib/course";
import { loadProgress } from "../progress";
import { Exam } from "@/components/learn/Exam";

export const metadata: Metadata = { title: "Final exam", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function ExamPage() {
  const progress = await loadProgress();

  return (
    <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
      <SiteHeader current="/learn" />
      <nav className="mt-10 text-[12.5px] text-[var(--color-ink-soft)]" aria-label="Breadcrumb">
        <Link href="/learn" className="hover:text-[var(--color-ink)]">Training</Link> <span className="text-[var(--color-ink-faint)]">/</span> Final exam
      </nav>
      <h1 className="mt-3 text-[30px] leading-[1.15] font-semibold tracking-tight sm:text-[36px]">Final exam</h1>
      <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[var(--color-ink-soft)]">
        {EXAM.questions} questions drawn from all {COURSE_STATS.modules} modules, {EXAM.minutes} minutes, pass at {EXAM.passPercent}%.
        The clock starts when you press begin. You can use {EXAM.attemptsPerDay} attempts a day. Pass and a certificate is issued
        immediately with a public verification code.
      </p>

      {!progress.signedIn ? (
        <div className="mt-8 rounded-xl border border-dashed border-[var(--color-rule)] p-6">
          <p className="text-[15px] font-medium">Sign in to take the exam</p>
          <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--color-ink-soft)]">
            The certificate is tied to an account so it can be verified later. Sign-in is a magic link; no password.
          </p>
          <Link href="/signin?next=/learn/exam" className="mt-4 inline-block rounded-lg bg-[var(--color-ink)] px-4 py-2.5 text-[14px] font-medium text-white">Sign in</Link>
        </div>
      ) : progress.certificateId ? (
        <div className="mt-8 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-6">
          <p className="text-[15px] font-medium">You&apos;ve already passed.</p>
          <p className="mt-1.5 text-[14px] text-[var(--color-ink-soft)]">Your certificate is issued. You can retake the exam for practice; the certificate stays as it is.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href={`/certificates/${progress.certificateId}`} className="rounded-lg bg-[var(--color-accent)] px-4 py-2.5 text-[14px] font-medium text-white">View certificate</Link>
          </div>
          <div className="mt-6 border-t border-[var(--color-rule)] pt-6">
            <Exam defaultName={progress.userName ?? ""} />
          </div>
        </div>
      ) : (
        <Exam defaultName={progress.userName ?? ""} />
      )}
    </div>
  );
}
