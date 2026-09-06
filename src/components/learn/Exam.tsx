"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { issuePaper, submitExam, type ExamResult } from "@/app/learn/actions";
import { EXAM, question } from "@/lib/course";

type Phase = "idle" | "running" | "done";

/**
 * The final exam. The paper is issued by the server as a signed token; the
 * questions themselves are rendered from the shared bank so the client never
 * receives the answer key. The timer is enforced server-side by the token's
 * expiry; the countdown here is the courtesy copy of it.
 */
export function Exam({ defaultName }: { defaultName: string }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [token, setToken] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [name, setName] = useState(defaultName);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (phase !== "running") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const remaining = Math.max(0, expiresAt - now);
  const mm = Math.floor(remaining / 60000);
  const ss = Math.floor((remaining % 60000) / 1000);

  useEffect(() => {
    if (phase === "running" && remaining === 0 && !pending) submit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, phase]);

  function begin() {
    setError(null);
    start(async () => {
      const r = await issuePaper();
      if ("error" in r) return setError(r.error);
      setToken(r.token); setIds(r.ids); setExpiresAt(r.expiresAt); setAnswers({}); setResult(null);
      setNow(Date.now()); setPhase("running");
      window.scrollTo({ top: 0 });
    });
  }

  function submit() {
    setError(null);
    start(async () => {
      const r = await submitExam(token, answers, name);
      if ("error" in r) return setError(r.error);
      setResult(r); setPhase("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  if (phase === "idle") {
    return (
      <div className="mt-8 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-6">
        <label htmlFor="holder" className="block text-[12.5px] font-medium text-[var(--color-ink-soft)]">Name as it should appear on the certificate</label>
        <input
          id="holder" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jordan Reyes"
          className="mt-1.5 w-full max-w-sm rounded-lg border border-[var(--color-rule)] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[var(--color-ink)] focus:ring-2 focus:ring-[var(--color-ink)]/10"
        />
        <p className="mt-4 text-[13.5px] leading-relaxed text-[var(--color-ink-soft)]">
          Once you begin, the {EXAM.minutes}-minute clock runs whether or not this tab is open. Unanswered questions count as wrong. Your paper is submitted automatically when time is up.
        </p>
        <button onClick={begin} disabled={pending || !name.trim()} className="mt-5 rounded-lg bg-[var(--color-ink)] px-5 py-2.5 text-[14px] font-medium text-white disabled:opacity-50">
          {pending ? "Preparing your paper…" : "Begin the exam"}
        </button>
        {error && <p className="mt-3 text-[13px] text-[var(--color-sev-safety)]">{error}</p>}
      </div>
    );
  }

  if (phase === "done" && result) {
    return (
      <div className="mt-8">
        <div className={`rounded-xl p-6 ${result.passed ? "bg-[var(--color-sev-maintenance-bg)] ring-1 ring-[var(--color-sev-maintenance-line)]" : "bg-[var(--color-sev-major-bg)] ring-1 ring-[var(--color-sev-major-line)]"}`}>
          <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-ink-faint)] uppercase">{result.passed ? "Passed" : "Not yet"}</p>
          <p className="mt-1 text-[28px] font-semibold tabular-nums">{result.percent}% <span className="text-[15px] font-normal text-[var(--color-ink-soft)]">({result.score} of {result.total})</span></p>
          {result.passed && result.certificateId ? (
            <>
              <p className="mt-2 text-[14.5px] leading-relaxed">Your certificate is issued. The verification code is <b className="font-mono">{result.certificateId}</b>.</p>
              <Link href={`/certificates/${result.certificateId}`} className="mt-4 inline-block rounded-lg bg-[var(--color-ink)] px-4 py-2.5 text-[14px] font-medium text-white">Open your certificate</Link>
            </>
          ) : (
            <p className="mt-2 text-[14.5px] leading-relaxed text-[var(--color-ink-soft)]">The pass mark is {EXAM.passPercent}%. Read the explanations below, revisit the modules they point to, and try again.</p>
          )}
        </div>

        <ol className="mt-8 space-y-4">
          {result.review.map((r, i) => {
            const q = question(r.id);
            if (!q) return null;
            return (
              <li key={r.id} className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5">
                <p className="text-[14.5px] font-medium leading-snug"><span className="mr-2 text-[var(--color-ink-faint)] tabular-nums">{i + 1}.</span>{q.prompt}</p>
                <ul className="mt-2.5 space-y-1 text-[13.5px]">
                  {q.options.map((o, j) => (
                    <li key={j} className={j === r.correct ? "font-medium text-[var(--color-sev-maintenance)]" : j === r.chosen ? "text-[var(--color-sev-safety)] line-through" : "text-[var(--color-ink-soft)]"}>{o}</li>
                  ))}
                </ul>
                <p className="mt-2.5 text-[13px] leading-relaxed text-[var(--color-ink-soft)]">{r.explain}</p>
              </li>
            );
          })}
        </ol>
        <button onClick={() => setPhase("idle")} className="mt-8 rounded-lg border border-[var(--color-rule)] px-4 py-2.5 text-[14px] font-medium">Back</button>
      </div>
    );
  }

  const answered = Object.keys(answers).length;
  return (
    <div className="mt-8">
      <div className="sticky top-0 z-10 -mx-5 mb-6 flex items-center justify-between border-b border-[var(--color-rule)] bg-[var(--color-canvas)]/92 px-5 py-2.5 backdrop-blur-sm sm:mx-0 sm:rounded-xl sm:border">
        <span className="text-[13px] text-[var(--color-ink-soft)]"><b className="text-[var(--color-ink)] tabular-nums">{answered}</b> of {ids.length} answered</span>
        <span className={`font-mono text-[14px] tabular-nums ${remaining < 5 * 60000 ? "text-[var(--color-sev-safety)]" : ""}`}>{mm}:{String(ss).padStart(2, "0")}</span>
      </div>

      <ol className="space-y-5">
        {ids.map((id, i) => {
          const q = question(id);
          if (!q) return null;
          return (
            <li key={id} className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5">
              <p className="text-[15px] font-medium leading-snug"><span className="mr-2 text-[var(--color-ink-faint)] tabular-nums">{i + 1}.</span>{q.prompt}</p>
              <div className="mt-3 space-y-1.5">
                {q.options.map((opt, j) => (
                  <label key={j} className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3.5 py-2.5 text-[14px] leading-relaxed transition ${answers[id] === j ? "border-[var(--color-ink)] bg-[var(--color-canvas)]" : "border-[var(--color-rule)] hover:border-[var(--color-ink-faint)]"}`}>
                    <input type="radio" name={id} value={j} checked={answers[id] === j} onChange={() => setAnswers({ ...answers, [id]: j })} className="mt-1 accent-[var(--color-ink)]" />
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <button onClick={submit} disabled={pending} className="rounded-lg bg-[var(--color-ink)] px-5 py-2.5 text-[14px] font-medium text-white disabled:opacity-60">
          {pending ? "Grading…" : answered < ids.length ? `Submit with ${ids.length - answered} unanswered` : "Submit exam"}
        </button>
        {error && <span className="text-[13px] text-[var(--color-sev-safety)]">{error}</span>}
      </div>
    </div>
  );
}
