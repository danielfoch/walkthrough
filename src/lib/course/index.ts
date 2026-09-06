import { m01 } from "./modules/m01-the-job";
import { m02 } from "./modules/m02-tools-and-safety";
import { m03 } from "./modules/m03-grounds-and-roof";
import { m04 } from "./modules/m04-exterior-and-structure";
import { m05 } from "./modules/m05-electrical";
import { m06 } from "./modules/m06-plumbing";
import { m07 } from "./modules/m07-hvac";
import { m08 } from "./modules/m08-interior";
import { m09 } from "./modules/m09-attic-and-environment";
import { m10 } from "./modules/m10-safety-and-garage";
import { m11 } from "./modules/m11-narrating-and-reporting";
import { EXAM, type Module, type Question, type Lesson } from "./types";

export { EXAM, CERTIFICATE_TITLE } from "./types";
export type { Module, Question, Lesson } from "./types";

export const COURSE: Module[] = [m01, m02, m03, m04, m05, m06, m07, m08, m09, m10, m11];

export const COURSE_STATS = {
  modules: COURSE.length,
  lessons: COURSE.reduce((n, m) => n + m.lessons.length, 0),
  questions: COURSE.reduce((n, m) => n + m.questions.length, 0),
  minutes: COURSE.reduce((n, m) => n + m.lessons.reduce((k, l) => k + l.minutes, 0), 0),
};

export function moduleBySlug(slug: string): Module | undefined {
  return COURSE.find((m) => m.slug === slug);
}

export function lessonBySlug(moduleSlug: string, lessonSlug: string): { module: Module; lesson: Lesson; index: number } | undefined {
  const module = moduleBySlug(moduleSlug);
  if (!module) return undefined;
  const index = module.lessons.findIndex((l) => l.slug === lessonSlug);
  if (index < 0) return undefined;
  return { module, lesson: module.lessons[index], index };
}

/** Progress keys are `${module}/${lesson}`. */
export function lessonKey(moduleSlug: string, lessonSlug: string) {
  return `${moduleSlug}/${lessonSlug}`;
}

const bank = new Map<string, { q: Question; module: string }>();
for (const m of COURSE) for (const q of m.questions) bank.set(q.id, { q, module: m.slug });

export function question(id: string): Question | undefined {
  return bank.get(id)?.q;
}

/**
 * Builds a final-exam paper: EXAM.questions ids spread across every module in
 * proportion to their bank size, shuffled. Deterministic for a given seed so
 * the same paper can be regenerated and checked.
 */
export function buildPaper(seed: number): string[] {
  const rng = mulberry32(seed);
  const perModule = COURSE.map((m) => ({ slug: m.slug, ids: m.questions.map((q) => q.id) }));
  const total = perModule.reduce((n, m) => n + m.ids.length, 0);
  const want = Math.min(EXAM.questions, total);

  // Largest-remainder apportionment so small modules still get a question.
  const raw = perModule.map((m) => (m.ids.length / total) * want);
  const take = raw.map(Math.floor);
  let left = want - take.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac);
  for (const { i } of order) { if (left <= 0) break; take[i] += 1; left -= 1; }

  const picked: string[] = [];
  perModule.forEach((m, i) => {
    const pool = shuffle([...m.ids], rng);
    picked.push(...pool.slice(0, Math.min(take[i], pool.length)));
  });
  return shuffle(picked, rng);
}

/** True when `ids` is a paper this module could have produced: right size, unique, all known. */
export function isValidPaper(ids: string[]): boolean {
  if (ids.length !== Math.min(EXAM.questions, bank.size)) return false;
  if (new Set(ids).size !== ids.length) return false;
  return ids.every((id) => bank.has(id));
}

export function grade(ids: string[], answers: Record<string, number>): { score: number; total: number; percent: number; passed: boolean; wrong: string[] } {
  let score = 0;
  const wrong: string[] = [];
  for (const id of ids) {
    const q = bank.get(id)?.q;
    if (!q) continue;
    if (answers[id] === q.answer) score += 1;
    else wrong.push(id);
  }
  const total = ids.length;
  const percent = total ? Math.round((score / total) * 100) : 0;
  return { score, total, percent, passed: percent >= EXAM.passPercent, wrong };
}

function mulberry32(a: number) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
