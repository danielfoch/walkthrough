import "server-only";
import { desc, eq, and } from "drizzle-orm";
import { db, lessonProgress, examAttempts, certificates } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { COURSE, lessonKey } from "@/lib/course";

export type Progress = {
  signedIn: boolean;
  userName: string | null;
  completed: Set<string>;
  /** Best module-quiz percent per module slug. */
  quizBest: Record<string, number>;
  finalBest: number | null;
  certificateId: string | null;
};

/** Everything the learn pages need to know about the current learner, in one pass. */
const SIGNED_OUT: Progress = { signedIn: false, userName: null, completed: new Set(), quizBest: {}, finalBest: null, certificateId: null };

export async function loadProgress(): Promise<Progress> {
  // The course is public. If the database or auth is unreachable, the pages
  // still read; only progress tracking and the exam need the account.
  let user: Awaited<ReturnType<typeof requireUser>>;
  try {
    user = await requireUser();
  } catch {
    return SIGNED_OUT;
  }
  if (!user) return SIGNED_OUT;

  const [rows, attempts, certs] = await Promise.all([
    db.select({ slug: lessonProgress.lessonSlug }).from(lessonProgress).where(eq(lessonProgress.userId, user.id)),
    db.select({ exam: examAttempts.exam, score: examAttempts.score, total: examAttempts.total }).from(examAttempts).where(eq(examAttempts.userId, user.id)),
    db.select({ id: certificates.id }).from(certificates).where(and(eq(certificates.userId, user.id))).orderBy(desc(certificates.issuedAt)).limit(1),
  ]);

  const quizBest: Record<string, number> = {};
  let finalBest: number | null = null;
  for (const a of attempts) {
    const pct = a.total ? Math.round((a.score / a.total) * 100) : 0;
    if (a.exam === "final") finalBest = Math.max(finalBest ?? 0, pct);
    else quizBest[a.exam] = Math.max(quizBest[a.exam] ?? 0, pct);
  }

  return {
    signedIn: true,
    userName: user.name ?? null,
    completed: new Set(rows.map((r) => r.slug)),
    quizBest,
    finalBest,
    certificateId: certs[0]?.id ?? null,
  };
}

export function moduleCompletion(progress: Progress, moduleSlug: string): { done: number; total: number } {
  const m = COURSE.find((x) => x.slug === moduleSlug);
  if (!m) return { done: 0, total: 0 };
  const done = m.lessons.filter((l) => progress.completed.has(lessonKey(m.slug, l.slug))).length;
  return { done, total: m.lessons.length };
}
