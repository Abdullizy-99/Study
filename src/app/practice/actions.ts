"use server";
import { revalidatePath } from "next/cache";
import { askAIText } from "@/lib/gemini";
import { isCorrect, markRows, type MarkInput } from "@/lib/marking";
import { MAX_LEAVES, estimateMinutes } from "@/lib/questions";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentStudent } from "@/lib/student-auth";
import { getStudentKeys } from "@/lib/student-ai-keys";
import type { QuestionType } from "@/lib/mock-data";

type Result = { error?: string };
type Graded = { question_id: string; awarded_marks: number | null; needs_review: boolean; ai_feedback?: string };

type QuestionRow = { id: string; type: string; correct_answer: string | null; marking_guide: string | null; marks: number; text: string };

async function ownSet(practiceId: string) {
  const student = await currentStudent();
  if (!student) return { error: "Please sign in again." } as const;
  const admin = createAdminClient();
  const { data: set, error: setError } = await admin.from("practice_sets").select("id, account_id, status, session_token").eq("id", practiceId).maybeSingle();
  // A real database error (e.g. a column this query asks for doesn't exist because
  // supabase/schema.sql hasn't been run, or hasn't been re-run since it last changed) used to
  // be swallowed here and reported as "Practice test not found." - identical, from the
  // student's side, to the test genuinely not existing, which made the real cause impossible
  // to tell apart from the database setup. Log the real reason server-side and say so plainly,
  // instead of guessing at "not found" when the row may well be sitting right there.
  if (setError) {
    console.error("ownSet: practice_sets lookup failed", setError);
    return { error: `Could not load this practice test (database said: ${setError.message}). Make sure supabase/schema.sql has been run in your Supabase project - it's safe to run again.` } as const;
  }
  if (!set) return { error: "Practice test not found." } as const;
  // The far more common way to land here: a different student account got logged into in
  // another tab since this one loaded - the session cookie is shared across the whole
  // browser, not per tab, so logging in elsewhere changes who "currentStudent()" is for
  // every open tab at once, including this one.
  if ((set.account_id as string) !== student.id) return { error: "This test belongs to a different account than the one now logged in. Log back into the account that made it." } as const;
  return { admin, student, set } as const;
}

// MAX_LEAVES (how many times the tab can be left before a test submits itself) now lives in
// lib/questions.ts, imported above - a "use server" file like this one may only export async
// functions, so a plain constant can't be exported from here directly.

/** Starts the clock. A freshly generated test sits as 'pending' with no started_at at all, so
 * nothing times out while a student is still reading the "ready?" screen - however long that
 * takes. This is the one moment started_at gets set, and from here the timer in
 * practice-runner.tsx counts down from exactly this instant. */
export async function startPractice(practiceId: string): Promise<Result> {
  const o = await ownSet(practiceId);
  if ("error" in o) return { error: o.error };
  if (o.set.status === "submitted") return {}; // nothing to start - the page will show the result instead
  if (o.set.status === "ready") return {}; // already started (e.g. a duplicate click) - leave started_at alone
  const { error } = await o.admin.from("practice_sets").update({ status: "ready", started_at: new Date().toISOString() }).eq("id", practiceId).eq("status", "pending");
  if (error) return { error: "Could not start this test. Try again." };
  return {};
}

/** Called once when the runner mounts (and again if the student chooses "Continue here" after
 * being taken over). Simply overwriting the token is the whole mechanism: whichever tab or
 * browser claimed most recently is the one whose token matches, by definition - there is
 * nothing to race or reconcile. */
export async function claimSession(practiceId: string): Promise<Result & { token?: string }> {
  const o = await ownSet(practiceId);
  if ("error" in o) return { error: o.error };
  if (o.set.status !== "ready") return {}; // already submitted elsewhere - nothing to claim
  const token = crypto.randomUUID();
  const { error } = await o.admin.from("practice_sets").update({ session_token: token, session_claimed_at: new Date().toISOString() }).eq("id", practiceId);
  if (error) return { error: "Could not start this session." };
  return { token };
}

/** Polled every few seconds by the runner. If the token it was given no longer matches what's in
 * the database, this test has been opened somewhere else since. */
export async function checkSession(practiceId: string, token: string): Promise<{ active: boolean; submitted?: boolean }> {
  const o = await ownSet(practiceId);
  if ("error" in o) return { active: true }; // a transient auth hiccup shouldn't lock someone out of their own test
  if (o.set.status !== "ready") return { active: true, submitted: true }; // finished elsewhere - let the page's own redirect handle it
  return { active: o.set.session_token === token };
}

/** Called when the page is hidden (another tab/app gets focus, or the browser is minimized).
 * Returns the new total so the runner can submit automatically once it reaches MAX_LEAVES. */
export async function reportLeave(practiceId: string): Promise<Result & { count?: number; max?: number }> {
  const o = await ownSet(practiceId);
  if ("error" in o) return { error: o.error };
  if (o.set.status !== "ready") return {};
  const { data, error } = await o.admin.rpc("increment_practice_leave", { p_id: practiceId }).single();
  if (error || !data) return { error: "Could not record this." };
  return { count: (data as { leave_count: number }).leave_count, max: MAX_LEAVES };
}

/** Marks one theory answer with the student's own AI against the question's marking guide - there
 * is no teacher here to confirm or override it, so this is the final mark. */
async function gradeTheory(q: QuestionRow, answer: string, keys: Awaited<ReturnType<typeof getStudentKeys>>): Promise<Graded> {
  const max = q.marks;
  const system = `You mark a student's own open-answer practice question. Compare their answer with the marking guide. Give whole or half marks from 0 to ${max}. Be fair and not too generous. Reply ONLY with JSON: {"marks": number, "feedback": "one or two short, encouraging sentences"}.`;
  const user = `QUESTION: ${q.text}\nMARKING GUIDE: ${q.marking_guide ?? "(none given)"}\nMAXIMUM MARKS: ${max}\nSTUDENT ANSWER: ${answer.slice(0, 4000)}`;
  try {
    const raw = await askAIText(system, user, keys);
    const parsed = JSON.parse(raw.replace(/^```json\s*|```\s*$/g, "").trim());
    let marks = Number(parsed.marks);
    if (!Number.isFinite(marks)) marks = 0;
    marks = Math.max(0, Math.min(max, Math.round(marks * 2) / 2));
    const feedback = String(parsed.feedback ?? "").slice(0, 400);
    return { question_id: q.id, awarded_marks: marks, needs_review: false, ai_feedback: feedback };
  } catch {
    return { question_id: q.id, awarded_marks: 0, needs_review: false, ai_feedback: "Could not be marked automatically. The marks shown are 0 for this question." };
  }
}

/** Submits a practice test: marks mcq/truefalse/short/fill automatically, asks the student's own AI
 * to mark any theory answers, saves everything, and reveals the correct answers from then on. */
export async function submitPractice(practiceId: string, answers: Record<string, string>): Promise<Result & { score?: number; max?: number }> {
  const o = await ownSet(practiceId);
  if ("error" in o) return { error: o.error };
  if (o.set.status === "submitted") return { error: "This test was already submitted." };
  if (o.set.status === "pending") return { error: "This test hasn't been started yet." };

  const { data: qData, error: qError } = await o.admin.from("practice_questions").select("id, type, correct_answer, marking_guide, marks, text").eq("practice_set_id", practiceId).order("position");
  if (qError) {
    console.error("submitPractice: practice_questions lookup failed", qError);
    return { error: `Could not load this test's questions (database said: ${qError.message}). Make sure supabase/schema.sql has been run in your Supabase project - it's safe to run again.` };
  }
  const questions = (qData ?? []) as QuestionRow[];
  if (questions.length === 0) return { error: "This test has no questions." };

  const inputs: MarkInput[] = questions.map((q) => ({
    question_id: q.id,
    type: q.type,
    correct_answer: q.correct_answer,
    marks: q.marks,
    answer_text: answers[q.id] ?? null,
  }));
  const { rows } = markRows(inputs);

  const keys = await getStudentKeys(o.student.id);
  const byId = new Map(questions.map((q) => [q.id, q]));

  const graded: Graded[] = await Promise.all(
    rows.map(async (r) => {
      const q = byId.get(r.question_id)!;
      if (q.type !== "theory") return r;
      const answer = (answers[r.question_id] ?? "").trim();
      if (!answer) return { question_id: r.question_id, awarded_marks: 0, needs_review: false };
      return gradeTheory(q, answer, keys);
    })
  );

  const failed = await Promise.all(
    graded.map(async (r) => {
      const { error } = await o.admin
        .from("practice_questions")
        .update({ answer_text: answers[r.question_id] ?? null, awarded_marks: r.awarded_marks, ai_feedback: r.ai_feedback ?? null })
        .eq("id", r.question_id);
      return Boolean(error);
    })
  );
  if (failed.some(Boolean)) return { error: "Could not save your answers. Try again." };

  const score = graded.reduce((sum, r) => sum + (Number(r.awarded_marks) || 0), 0);
  const max = questions.reduce((sum, q) => sum + q.marks, 0);
  await o.admin.from("practice_sets").update({ status: "submitted", submitted_at: new Date().toISOString(), score, max_score: max }).eq("id", practiceId);
  revalidatePath(`/practice/${practiceId}`);
  revalidatePath("/practice");
  return { score, max };
}

/** "Practice just what I missed": a fresh attempt built only from the questions answered wrong
 * or left blank last time - the companion to "Redo with new questions" (api/practice/redo),
 * which writes a whole new set instead. This one reuses the exact same questions, so it's
 * instant and needs no AI call. Lands as a normal 'pending' test, so it goes through the usual
 * "before you start" screen like any other. */
export async function practiceMissed(oldPracticeId: string): Promise<Result & { practiceId?: string }> {
  const o = await ownSet(oldPracticeId);
  if ("error" in o) return { error: o.error };
  if (o.set.status !== "submitted") return { error: "Finish this test first." };

  const { data: setRow, error: setErr } = await o.admin.from("practice_sets").select("title, subject, source_notes").eq("id", oldPracticeId).single();
  if (setErr || !setRow) {
    console.error("practiceMissed: practice_sets lookup failed", setErr);
    return { error: "Could not load the original test." };
  }

  const { data: qData, error: qError } = await o.admin
    .from("practice_questions")
    .select("type, text, options, correct_answer, marking_guide, marks, answer_text, awarded_marks")
    .eq("practice_set_id", oldPracticeId)
    .order("position");
  if (qError) {
    console.error("practiceMissed: practice_questions lookup failed", qError);
    return { error: `Could not load the original questions (database said: ${qError.message}).` };
  }
  type OldQuestion = {
    type: string;
    text: string;
    options: unknown;
    correct_answer: string | null;
    marking_guide: string | null;
    marks: number;
    answer_text: string | null;
    awarded_marks: number | null;
  };
  const questions = (qData ?? []) as OldQuestion[];

  const missed = questions.filter((q) => {
    const given = (q.answer_text ?? "").trim();
    if (!given) return true; // left blank counts as missed
    if (q.type === "theory") return Number(q.awarded_marks ?? 0) < q.marks; // anything less than full credit
    return !(q.correct_answer && isCorrect(given, q.correct_answer));
  });
  if (missed.length === 0) return { error: "Everything here was already right - nothing to practice again!" };

  const counts: Partial<Record<QuestionType, number>> = {};
  for (const q of missed) counts[q.type as QuestionType] = (counts[q.type as QuestionType] ?? 0) + 1;

  const title = (setRow.title as string).startsWith("Review: ") ? (setRow.title as string) : `Review: ${setRow.title}`;
  const { data: newSet, error: insertSetErr } = await o.admin
    .from("practice_sets")
    .insert({ account_id: o.student.id, title, subject: setRow.subject, time_limit_minutes: estimateMinutes(counts), source_notes: setRow.source_notes })
    .select("id")
    .single();
  if (insertSetErr || !newSet) {
    console.error("practiceMissed: practice_sets insert failed", insertSetErr);
    return { error: "Could not create the review test." };
  }

  const rows = missed.map((q, i) => ({
    practice_set_id: newSet.id,
    position: i + 1,
    type: q.type,
    text: q.text,
    options: q.options,
    correct_answer: q.correct_answer,
    marking_guide: q.marking_guide,
    marks: q.marks,
  }));
  const { error: insertQErr } = await o.admin.from("practice_questions").insert(rows);
  if (insertQErr) {
    console.error("practiceMissed: practice_questions insert failed", insertQErr);
    await o.admin.from("practice_sets").delete().eq("id", newSet.id);
    return { error: "Could not save the review questions." };
  }

  revalidatePath("/practice");
  return { practiceId: newSet.id as string };
}

/** Removes a practice test from the list (its questions go with it). */
export async function deletePracticeSet(practiceId: string): Promise<Result> {
  const o = await ownSet(practiceId);
  if ("error" in o) return { error: o.error };
  const { error } = await o.admin.from("practice_sets").delete().eq("id", practiceId);
  if (error) return { error: "Could not delete this test." };
  revalidatePath("/practice");
  return {};
}
