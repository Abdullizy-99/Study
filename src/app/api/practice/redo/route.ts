import { NextResponse } from "next/server";
import { GeneratePracticeError, generatePracticeSet } from "@/lib/generate-practice";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentStudent } from "@/lib/student-auth";
import { countKeys, getKeyStatus, getStudentKeys } from "@/lib/student-ai-keys";
import type { QuestionType } from "@/lib/mock-data";

export const runtime = "nodejs";
export const maxDuration = 300;

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

// How many of the old questions get sent to the AI as "don't repeat these" - capped so the
// prompt itself doesn't grow without bound on a huge test.
const MAX_AVOID = 80;

/** Reuses the SAME notes a finished practice test was written from, but asks the AI for a whole
 * new set of questions and explicitly tells it not to repeat the old ones (see the "avoid"
 * parameter of writeQuestions in lib/gemini.ts) - the point being that simply re-opening the
 * same test would let a student answer from memory (or a saved answer key) instead of actually
 * studying the material again. */
export async function POST(req: Request) {
  const student = await currentStudent();
  if (!student) return fail("Please sign in again.", 401);

  const status = await getKeyStatus(student.id);
  if (countKeys(status) < 2) return fail("Add at least 2 of your 3 AI keys in Connect your AI first.", 403);

  let body: { practiceId?: string };
  try {
    body = await req.json();
  } catch {
    return fail("Bad request.");
  }
  const practiceId = (body.practiceId ?? "").trim();
  if (!practiceId) return fail("Missing practice test.");

  const admin = createAdminClient();
  const { data: oldSet, error: setError } = await admin.from("practice_sets").select("id, account_id, title, subject, source_notes").eq("id", practiceId).maybeSingle();
  if (setError) {
    console.error("redo: practice_sets lookup failed", setError);
    return fail(`Could not load the original test (database said: ${setError.message}).`, 500);
  }
  if (!oldSet || oldSet.account_id !== student.id) return fail("That practice test was not found.", 404);
  if (!oldSet.source_notes) return fail("This test was made before its notes were saved for redoing - make a new one from scratch instead.", 400);

  const { data: oldQuestions, error: qError } = await admin.from("practice_questions").select("type, text").eq("practice_set_id", practiceId);
  if (qError || !oldQuestions || oldQuestions.length === 0) {
    console.error("redo: practice_questions lookup failed", qError);
    return fail("Could not read the original test's questions.", 500);
  }

  const counts: Partial<Record<QuestionType, number>> = {};
  for (const q of oldQuestions) counts[q.type as QuestionType] = (counts[q.type as QuestionType] ?? 0) + 1;
  const avoid = oldQuestions.map((q) => q.text as string).slice(0, MAX_AVOID);

  const title = (oldSet.title as string).startsWith("Redo: ") ? (oldSet.title as string) : `Redo: ${oldSet.title}`;

  try {
    const keys = await getStudentKeys(student.id);
    const result = await generatePracticeSet({
      accountId: student.id,
      title,
      subject: (oldSet.subject as string | null) ?? null,
      notes: oldSet.source_notes as string,
      counts,
      avoid,
      keys,
    });
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof GeneratePracticeError) return fail(e.message, e.status);
    console.error("redo failed", e);
    return fail("Something went wrong while writing new questions.", 500);
  }
}
