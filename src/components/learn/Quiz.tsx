"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { submitQuiz, type QuizResult } from "@/app/learn/actions";

export type QuizQuestion = { id: string; prompt: string; options: string[] };

export function Quiz({ moduleSlug, questions, nextHref, nextLabel }: { moduleSlug: string; questions: QuizQuestion[]; nextHref: string; nextLabel: string }) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const answered = Object.keys(answers).length;

  function submit() {
    setError(null);
    start(async () => {
      const r = await submitQuiz(moduleSlug, answers);
      if ("error" in r) setError(r.error);
      else { setResult(r); window.scrollTo({ top: 0, behavior: "smooth" }); }
    });
  }

  return (
    <div className="mt-8">
      {result && (
        <div className={`mb-8 rounded-xl p-5 ${result.passed ? "bg-[var(--color-sev-maintenance-bg)] ring-1 ring-[var(--color-sev-maintenance-line)]" : "bg-[var(--color-sev-major-bg)] ring-1 ring-[var(--color-sev-major-line)]"}`}>
          <p className="text-[22px] font-semibold tabular-nums">{result.score} / {result.total} <span className="text-[15px] font-normal text-[var(--color-ink-soft)]">({result.percent}%)</span></p>
          <p className="mt-1 text-[14px] text-[var(--color-ink-soft)]">
            {result.passed ? "Solid. Read the explanations below, then move on." : "Under the 80% mark. Read the explanations, reread the lesson they point to, and try again."}
            {result.recorded ? "" : " Sign in to have scores recorded."}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button onClick={() => { setResult(null); setAnswers({}); }} className="rounded-lg border border-[var(--color-rule)] px-3.5 py-2 text-[13.5px] font-medium">Try again</button>
            <Link href={nextHref} className="rounded-lg bg-[var(--color-ink)] px-3.5 py-2 text-[13.5px] font-medium text-white">{nextLabel} →</Link>
          </div>
        </div>
      )}

      <ol className="space-y-6">
        {questions.map((q, i) => {
          const r = result?.review.find((x) => x.id === q.id);
          return (
            <li key={q.id} className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5">
              <p className="text-[15px] font-medium leading-snug"><span className="mr-2 text-[var(--color-ink-faint)] tabular-nums">{i + 1}.</span>{q.prompt}</p>
              <div className="mt-3 space-y-1.5">
                {q.options.map((opt, j) => {
                  const chosen = answers[q.id] === j;
                  const isCorrect = r && r.correct === j;
                  const isWrongChoice = r && r.chosen === j && r.correct !== j;
                  return (
                    <label
                      key={j}
                      className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-2.5 text-[14px] leading-relaxed transition ${
                        isCorrect ? "border-[var(--color-sev-maintenance-line)] bg-[var(--color-sev-maintenance-bg)]"
                        : isWrongChoice ? "border-[var(--color-sev-safety-line)] bg-[var(--color-sev-safety-bg)]"
                        : chosen ? "border-[var(--color-ink)] bg-[var(--color-canvas)]"
                        : "border-[var(--color-rule)] hover:border-[var(--color-ink-faint)]"
                      }`}
                    >
                      <input
                        type="radio" name={q.id} value={j} checked={chosen} disabled={!!result}
                        onChange={() => setAnswers({ ...answers, [q.id]: j })}
                        className="mt-1 accent-[var(--color-ink)]"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
              {r && (
                <p className="mt-3 rounded-lg bg-[var(--color-canvas)] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[var(--color-ink-soft)]">
                  <span className="font-medium text-[var(--color-ink)]">{r.chosen === r.correct ? "Correct. " : "Not quite. "}</span>{r.explain}
                </p>
              )}
            </li>
          );
        })}
      </ol>

      {!result && (
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button
            onClick={submit}
            disabled={pending || answered < questions.length}
            className="rounded-lg bg-[var(--color-ink)] px-5 py-2.5 text-[14px] font-medium text-white disabled:opacity-50"
          >
            {pending ? "Grading…" : "Submit answers"}
          </button>
          <span className="text-[13px] text-[var(--color-ink-faint)]">{answered} of {questions.length} answered</span>
          {error && <span className="text-[13px] text-[var(--color-sev-safety)]">{error}</span>}
        </div>
      )}
    </div>
  );
}
