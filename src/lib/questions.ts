import type { GeneratedQuestion } from "@/lib/gemini";
import type { QuestionType } from "@/lib/mock-data";

export const QUESTION_TYPES: QuestionType[] = ["mcq", "truefalse", "short", "fill", "theory"];

// Minutes allowed per question, by type - a fixed rule, not something the AI decides. Quick
// recognition-style questions get a minute or less; a theory/essay answer gets room to write.
const MINUTES_PER_QUESTION: Record<QuestionType, number> = { truefalse: 0.5, mcq: 1, fill: 1, short: 2, theory: 4 };
const MIN_TOTAL_MINUTES = 5;

/** How many times the tab can be left (another tab/app, the browser minimized) before a
 * practice test submits itself automatically, the same as the timer running out - enforced in
 * src/app/practice/actions.ts (reportLeave). A plain constant, not something the AI decides.
 * Every place that tells the student this number (the "before you start" guidance, the
 * runner's own header) imports it from here instead of repeating the literal number, so what's
 * shown can never drift from what's actually enforced.
 *
 * Kept deliberately low (not a generous "10 tab-switches allowed" cushion): the whole point of
 * this limit is to make leaving the page to look an answer up somewhere else a real risk, not
 * a free action a student can do nine times over with no consequence. */
export const MAX_LEAVES = 3;

/** How long a practice test's timer runs for, worked out from what was asked for - never by the AI. */
export function estimateMinutes(counts: Partial<Record<QuestionType, number>>): number {
  const total = QUESTION_TYPES.reduce((sum, t) => sum + MINUTES_PER_QUESTION[t] * (counts[t] ?? 0), 0);
  return Math.max(MIN_TOTAL_MINUTES, Math.ceil(total));
}

/** Checks one question from Gemini and turns it into a database row. Returns null if unusable. */
export function cleanQuestion(q: GeneratedQuestion) {
  if (!QUESTION_TYPES.includes(q.type) || typeof q.text !== "string" || !q.text.trim()) return null;
  let options: string[] | null = null;
  if (q.type === "mcq") {
    options = (q.options ?? []).map(String).filter(Boolean).slice(0, 5);
    if (options.length < 2) return null;
  }
  if (q.type === "truefalse") options = ["True", "False"];
  return {
    type: q.type,
    text: q.text.trim(),
    options,
    correct_answer: q.type === "theory" ? null : String(q.correct_answer ?? "").trim() || null,
    marking_guide: q.type === "theory" ? String(q.marking_guide ?? "").trim() || null : null,
    marks: Number.isFinite(q.marks) && (q.marks as number) >= 0 ? Math.round(q.marks as number) : 1,
  };
}
