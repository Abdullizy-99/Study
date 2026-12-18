// SERVER ONLY. Shared by src/app/api/practice/generate/route.ts (a brand new practice test) and
// src/app/api/practice/redo/route.ts ("redo with new questions") - both end up here once they've
// worked out what notes, counts and (for a redo) questions-to-avoid-repeating to use.
import { GeminiError, writeQuestions, type AIKeys } from "@/lib/gemini";
import { cleanQuestion, estimateMinutes, QUESTION_TYPES } from "@/lib/questions";
import { createAdminClient } from "@/lib/supabase/admin";
import type { QuestionType } from "@/lib/mock-data";

export class GeneratePracticeError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/** Writes a fresh set of questions with AI and saves them as a new practice_sets row (plus its
 * practice_questions). notes is stored on the row as source_notes, which is what makes "redo
 * with new questions" possible later without asking the student to re-upload anything. */
export async function generatePracticeSet(params: {
  accountId: string;
  title: string;
  subject: string | null;
  notes: string;
  counts: Partial<Record<QuestionType, number>>;
  avoid: string[];
  keys: AIKeys;
}): Promise<{ practiceId: string; count: number }> {
  const { accountId, title, subject, notes, counts, avoid, keys } = params;

  let generated;
  try {
    generated = await writeQuestions(notes, counts, avoid, keys);
  } catch (e) {
    if (e instanceof GeminiError) throw new GeneratePracticeError(e.message, e.status >= 400 && e.status < 600 ? e.status : 500);
    console.error("generatePracticeSet: writeQuestions failed", e);
    throw new GeneratePracticeError("Something went wrong while writing the questions.", 500);
  }
  const rows = generated.map(cleanQuestion).filter((q): q is NonNullable<ReturnType<typeof cleanQuestion>> => q !== null);
  if (rows.length === 0) throw new GeneratePracticeError("Your AI did not return any usable questions. Try again.", 502);
  rows.sort((a, b) => QUESTION_TYPES.indexOf(a.type) - QUESTION_TYPES.indexOf(b.type));

  const admin = createAdminClient();
  const { data: set, error: setError } = await admin
    .from("practice_sets")
    .insert({ account_id: accountId, title, subject, time_limit_minutes: estimateMinutes(counts), source_notes: notes })
    .select("id")
    .single();
  if (setError || !set) {
    console.error("generatePracticeSet: practice_sets insert failed", setError);
    throw new GeneratePracticeError("Could not save the practice test. Make sure supabase/schema.sql has been run.", 500);
  }

  const { error: qError } = await admin.from("practice_questions").insert(rows.map((q, i) => ({ practice_set_id: set.id, position: i + 1, ...q })));
  if (qError) {
    console.error("generatePracticeSet: practice_questions insert failed", qError);
    await admin.from("practice_sets").delete().eq("id", set.id);
    throw new GeneratePracticeError("Could not save the questions.", 500);
  }

  return { practiceId: set.id as string, count: rows.length };
}
