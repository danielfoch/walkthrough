"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { markLesson } from "../../actions";

export function MarkComplete({ moduleSlug, lessonSlug, done, signedIn }: { moduleSlug: string; lessonSlug: string; done: boolean; signedIn: boolean }) {
  const [isDone, setDone] = useState(done);
  const [pending, start] = useTransition();

  if (!signedIn) {
    return (
      <Link href={`/signin?next=/learn/${moduleSlug}/${lessonSlug}`} className="text-[13px] text-[var(--color-ink-soft)] underline underline-offset-2 hover:text-[var(--color-ink)]">
        Sign in to track progress
      </Link>
    );
  }
  if (isDone) return <span className="text-[13px] font-medium text-[var(--color-accent)]">✓ Completed</span>;

  return (
    <button
      onClick={() => start(async () => { const r = await markLesson(moduleSlug, lessonSlug); if (r.ok) setDone(true); })}
      disabled={pending}
      className="rounded-lg border border-[var(--color-rule)] px-3.5 py-2 text-[13.5px] font-medium transition hover:border-[var(--color-ink-faint)] disabled:opacity-60"
    >
      {pending ? "Saving…" : "Mark complete"}
    </button>
  );
}
