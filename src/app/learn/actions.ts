"use server";

import { and, desc, eq, gt } from "drizzle-orm";
import { SignJWT, jwtVerify } from "jose";
import { customAlphabet } from "nanoid";
import { db, lessonProgress, examAttempts, certificates } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { EXAM, buildPaper, grade, isValidPaper, lessonKey, moduleBySlug, question } from "@/lib/course";

export type QuizResult = {
  score: number;
  total: number;
  percent: number;
  passed: boolean;
  review: { id: string; correct: number; chosen: number | null; explain: string }[];
  recorded: boolean;
};

export async function markLesson(moduleSlug: string, lessonSlug: string): Promise<{ ok: boolean }> {
  const user = await requireUser();
  if (!user) return { ok: false };
  await db
    .insert(lessonProgress)
    .values({ userId: user.id, lessonSlug: lessonKey(moduleSlug, lessonSlug) })
    .onConflictDoNothing();
  return { ok: true };
}

/** Module quizzes are open to everyone; results are recorded only for signed-in learners. */
export async function submitQuiz(moduleSlug: string, answers: Record<string, number>): Promise<QuizResult | { error: string }> {
  const module = moduleBySlug(moduleSlug);
  if (!module) return { error: "Unknown module." };
  const ids = module.questions.map((q) => q.id);
  const g = grade(ids, answers);
  const review = module.questions.map((q) => ({ id: q.id, correct: q.answer, chosen: answers[q.id] ?? null, explain: q.explain }));

  let recorded = false;
  const user = await requireUser();
  if (user) {
    await db.insert(examAttempts).values({
      userId: user.id, exam: module.slug, questionIds: ids, answers, score: g.score, total: g.total, passed: g.passed ? 1 : 0,
    });
    recorded = true;
  }
  return { ...g, review, recorded };
}

/* ------------------------------------------------------------------------ */
/* Final exam: the paper is a signed token, so it cannot be chosen or edited */
/* by the client, and its age enforces the time limit without a DB row.     */
/* ------------------------------------------------------------------------ */

function key() {
  return new TextEncoder().encode(env.authSecret);
}

export async function issuePaper(): Promise<{ token: string; ids: string[]; expiresAt: number } | { error: string }> {
  const user = await requireUser();
  if (!user) return { error: "Sign in to take the exam." };

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const recent = await db
    .select({ id: examAttempts.id })
    .from(examAttempts)
    .where(and(eq(examAttempts.userId, user.id), eq(examAttempts.exam, "final"), gt(examAttempts.submittedAt, since)));
  if (recent.length >= EXAM.attemptsPerDay) {
    return { error: `You've used today's ${EXAM.attemptsPerDay} attempts. Try again tomorrow.` };
  }

  const seed = Math.floor(Math.random() * 2 ** 31);
  const ids = buildPaper(seed);
  const expiresAt = Date.now() + EXAM.minutes * 60 * 1000;
  const token = await new SignJWT({ seed, uid: user.id })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt / 1000) + 120) // two minutes' grace for the submit round-trip
    .sign(key());
  return { token, ids, expiresAt };
}

export type ExamResult = QuizResult & { certificateId: string | null; attemptId: string };

const certId = customAlphabet("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 10);

export async function submitExam(
  token: string,
  answers: Record<string, number>,
  holderName: string,
): Promise<ExamResult | { error: string }> {
  const user = await requireUser();
  if (!user) return { error: "Sign in to submit the exam." };

  let seed: number;
  try {
    const { payload } = await jwtVerify(token, key());
    if (payload.uid !== user.id || typeof payload.seed !== "number") return { error: "This paper isn't yours." };
    seed = payload.seed;
  } catch {
    return { error: "Time is up on this paper, or it is invalid. Start a new attempt." };
  }

  const ids = buildPaper(seed);
  if (!isValidPaper(ids)) return { error: "Paper could not be rebuilt." };

  const name = holderName.trim().slice(0, 120);
  if (!name) return { error: "Enter the name that should appear on the certificate." };

  const g = grade(ids, answers);
  const [attempt] = await db
    .insert(examAttempts)
    .values({ userId: user.id, exam: "final", questionIds: ids, answers, score: g.score, total: g.total, passed: g.passed ? 1 : 0 })
    .returning({ id: examAttempts.id });

  let certificateId: string | null = null;
  if (g.passed) {
    // One certificate per person: a re-pass refreshes nothing, it just links back.
    const [existing] = await db
      .select({ id: certificates.id })
      .from(certificates)
      .where(eq(certificates.userId, user.id))
      .orderBy(desc(certificates.issuedAt))
      .limit(1);
    if (existing) certificateId = existing.id;
    else {
      certificateId = certId();
      await db.insert(certificates).values({
        id: certificateId, userId: user.id, attemptId: attempt.id, holderName: name, score: g.score, total: g.total,
      });
    }
  }

  const review = ids.map((id) => {
    const q = question(id)!;
    return { id, correct: q.answer, chosen: answers[id] ?? null, explain: q.explain };
  });
  return { ...g, review, recorded: true, certificateId, attemptId: attempt.id };
}
