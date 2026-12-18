import { NextResponse } from "next/server";
import { buildDocxBuffer, buildPdfBuffer, buildTxt, type ExportData, type ExportQuestion } from "@/lib/export-answers";
import { questionTypeLabels, type QuestionType } from "@/lib/mock-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { currentStudent } from "@/lib/student-auth";

export const runtime = "nodejs";

const CONTENT_TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain; charset=utf-8",
} as const;

function safeFileName(title: string) {
  return title.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "practice-test";
}

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const format = new URL(req.url).searchParams.get("format");
  if (format !== "pdf" && format !== "docx" && format !== "txt") {
    return NextResponse.json({ error: "format must be pdf, docx, or txt." }, { status: 400 });
  }

  const student = await currentStudent();
  if (!student) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const admin = createAdminClient();
  const { data: set, error: setError } = await admin
    .from("practice_sets")
    .select("id, account_id, title, subject, status, submitted_at, score, max_score")
    .eq("id", params.id)
    .maybeSingle();
  if (setError) return NextResponse.json({ error: `Database said: ${setError.message}` }, { status: 500 });
  if (!set || set.account_id !== student.id) return NextResponse.json({ error: "That practice test was not found." }, { status: 404 });
  // The correct answer and marking guide are only ever readable once a test is submitted (the
  // same rule the results page itself follows), so there's nothing to export before then.
  if (set.status !== "submitted") return NextResponse.json({ error: "This test hasn't been finished yet." }, { status: 400 });

  const { data: qData, error: qError } = await admin
    .from("practice_questions")
    .select("position, type, text, correct_answer, marking_guide, marks, answer_text, awarded_marks, ai_feedback")
    .eq("practice_set_id", set.id)
    .order("position");
  if (qError) return NextResponse.json({ error: `Database said: ${qError.message}` }, { status: 500 });

  const score = Number(set.score ?? 0);
  const maxScore = Number(set.max_score ?? 0);
  const data: ExportData = {
    studentName: student.full_name,
    title: set.title as string,
    subject: (set.subject as string | null) ?? null,
    dateLabel: new Date((set.submitted_at as string) ?? Date.now()).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }),
    score,
    maxScore,
    percent: maxScore ? Math.round((score / maxScore) * 100) : 0,
    questions: (qData ?? []).map(
      (q, i): ExportQuestion => ({
        index: i + 1,
        typeLabel: questionTypeLabels[q.type as QuestionType],
        text: q.text as string,
        yourAnswer: ((q.answer_text as string | null) ?? "").trim(),
        marks: q.marks as number,
        awardedMarks: Number(q.awarded_marks ?? 0),
        correctAnswer: q.type === "theory" ? null : ((q.correct_answer as string | null) ?? ""),
        markingGuide: q.type === "theory" ? ((q.marking_guide as string | null) ?? null) : null,
        aiFeedback: q.type === "theory" ? ((q.ai_feedback as string | null) ?? null) : null,
      })
    ),
  };

  let body: Uint8Array | string;
  try {
    if (format === "txt") body = buildTxt(data);
    else if (format === "pdf") body = new Uint8Array(await buildPdfBuffer(data));
    else body = new Uint8Array(await buildDocxBuffer(data));
  } catch (e) {
    console.error(`export (${format}) failed`, e);
    return NextResponse.json({ error: "Could not build that file. Try again." }, { status: 500 });
  }

  // TypeScript's current lib.dom types for BodyInit don't line up with the generic
  // Uint8Array<ArrayBufferLike> this TS/Node combination infers (a known typings friction, not
  // a runtime issue - Next.js/undici both accept a Uint8Array body just fine).
  return new NextResponse(body as BodyInit, {
    headers: {
      "Content-Type": CONTENT_TYPES[format],
      "Content-Disposition": `attachment; filename="${safeFileName(data.title)}.${format}"`,
    },
  });
}
