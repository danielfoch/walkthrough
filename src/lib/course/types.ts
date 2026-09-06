/**
 * The free training curriculum. Content is data so the same modules render as
 * pages, feed the quizzes and the final exam, and can be read by the app.
 */
export type Lesson = {
  slug: string;
  title: string;
  minutes: number;
  /** Paragraphs. Lines beginning with "- " render as a list; "## " as a subheading. */
  body: string;
  keyPoints: string[];
  /** Checklist item ids this lesson teaches, for cross-linking. */
  checklist?: string[];
};

export type Question = {
  id: string;
  prompt: string;
  options: string[];
  /** Index into options. */
  answer: number;
  explain: string;
};

export type Module = {
  slug: string;
  number: number;
  title: string;
  summary: string;
  lessons: Lesson[];
  questions: Question[];
};

export const EXAM = {
  /** Questions drawn per attempt, spread across modules. */
  questions: 50,
  passPercent: 80,
  minutes: 90,
  /** Attempts allowed per rolling 24 hours. */
  attemptsPerDay: 3,
} as const;

export const CERTIFICATE_TITLE = "Certificate of Completion · Residential Home Inspection Fundamentals";
