import { NextResponse } from "next/server";
import { GeminiError, writeQuestions } from "@/lib/gemini";
import { cleanQuestion, estimateMinutes, QUESTION_TYPES } from "@/lib/questions";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentStudent } from "@/lib/student-auth";
import { countKeys, getKeyStatus, getStudentKeys } from "@/lib/student-ai-keys";
import type { QuestionType } from "@/lib/mock-data";

export const runtime = "nodejs";
export const maxDuration = 300;

const MAX_CHARS = 400_000;
const SEND_CHARS = 60_000; // enough for a good practice test, and fast
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

// For long documents, take evenly spaced pieces so questions cover the whole thing.
function sampleNotes(text: string) {
  if (text.length <= SEND_CHARS) return text;
  const parts = 8;
  const size = Math.floor(SEND_CHARS / parts);
  const step = Math.floor((text.length - size) / (parts - 1));
  return Array.from({ length: parts }, (_, i) => text.slice(i * step, i * step + size)).join("\n\n[...]\n\n");
}

export async function POST(req: Request) {
  const student = await currentStudent();
  if (!student) return fail("Please sign in again.", 401);

  // Checked again here even though the page already gates on this, so the API can't be called directly
  // to skip "Connect your AI" and spend keys that don't exist.
  const status = await getKeyStatus(student.id);
  if (countKeys(status) < 2) return fail("Add at least 2 of your 3 AI keys in Connect your AI first.", 403);

  let body: { title?: string; subject?: string; notes?: string; counts?: Record<string, number> };
  try {
    body = await req.json();
  } catch {
    return fail("Bad request.");
  }

  const title = (body.title ?? "").trim();
  const notes = sampleNotes((body.notes ?? "").trim().slice(0, MAX_CHARS));
  if (!title) return fail("Give your practice test a title.");
  if (notes.length < 50) return fail("Upload a file or paste some notes first.");

  const counts: Partial<Record<QuestionType, number>> = {};
  let total = 0;
  for (const t of QUESTION_TYPES) {
    const n = Math.max(0, Math.min(50, Math.floor(Number(body.counts?.[t] ?? 0))));
    if (n > 0) {
      counts[t] = n;
      total += n;
    }
  }
  if (total === 0) return fail("Turn on at least one question type.");
  if (total > 100) return fail("Ask for 100 questions or fewer at a time.");

  try {
    const keys = await getStudentKeys(student.id);
    const generated = await writeQuestions(notes, counts, [], keys);
    const rows = generated.map(cleanQuestion).filter((q): q is NonNullable<ReturnType<typeof cleanQuestion>> => q !== null);
    if (rows.length === 0) return fail("Your AI did not return any usable questions. Try again.", 502);

    rows.sort((a, b) => QUESTION_TYPES.indexOf(a.type) - QUESTION_TYPES.indexOf(b.type));

    const admin = createAdminClient();
    const { data: set, error: setError } = await admin
      .from("practice_sets")
      .insert({
        account_id: student.id,
        title,
        subject: (body.subject ?? "").trim().slice(0, 80) || null,
        time_limit_minutes: estimateMinutes(counts),
      })
      .select("id")
      .single();
    if (setError || !set) {
      console.error("practice_sets insert failed", setError);
      return fail("Could not save the practice test. Make sure supabase/student_practice.sql has been run.", 500);
    }

    const { error: qError } = await admin.from("practice_questions").insert(rows.map((q, i) => ({ practice_set_id: set.id, position: i + 1, ...q })));
    if (qError) {
      console.error("practice_questions insert failed", qError);
      await admin.from("practice_sets").delete().eq("id", set.id);
      return fail("Could not save the questions.", 500);
    }

    return NextResponse.json({ practiceId: set.id, count: rows.length });
  } catch (e) {
    if (e instanceof GeminiError) return fail(e.message, e.status >= 400 && e.status < 600 ? e.status : 500);
    console.error("practice generate failed", e);
    return fail("Something went wrong while writing the questions.", 500);
  }
}
