import { NextResponse } from "next/server";
import { GeneratePracticeError, generatePracticeSet } from "@/lib/generate-practice";
import { QUESTION_TYPES } from "@/lib/questions";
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
    const result = await generatePracticeSet({
      accountId: student.id,
      title,
      subject: (body.subject ?? "").trim().slice(0, 80) || null,
      notes,
      counts,
      avoid: [],
      keys,
    });
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof GeneratePracticeError) return fail(e.message, e.status);
    console.error("practice generate failed", e);
    return fail("Something went wrong while writing the questions.", 500);
  }
}
