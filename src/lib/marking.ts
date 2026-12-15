// Pure marking logic shared by every question type. Right = full marks, wrong = 0; theory/essay
// answers are graded separately with AI (see src/app/practice/actions.ts).

/** Lower case, no punctuation, no a/an/the, single spaces. */
export function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9.\s-]/g, " ")
    .replace(/(?<!\d)\.|\.(?!\d)/g, " ") // keep decimal points only
    .replace(/\b(a|an|the)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function sameNumber(a: string, b: string) {
  const x = Number(a.replace(/,/g, ""));
  const y = Number(b.replace(/,/g, ""));
  return a.trim() !== "" && b.trim() !== "" && Number.isFinite(x) && Number.isFinite(y) && x === y;
}

/** The correct answer can list alternatives: "colour / color" or "Lagos; Abuja". */
export function isCorrect(student: string, correct: string) {
  const s = normalize(student);
  if (!s) return false;
  const options = correct.split(/\s*(?:\/|;|\bor\b)\s*/i).filter(Boolean);
  if (!options.includes(correct)) options.push(correct);
  return options.some((o) => {
    const n = normalize(o);
    return n !== "" && (n === s || sameNumber(n, s));
  });
}

export type MarkInput = { question_id: string; type: string; correct_answer: string | null; marks: number; answer_text: string | null };

/** Pure marking. Right = full marks, wrong = 0. Theory is left ungraded here - the caller grades it
 * separately with AI, since there is no teacher to review it. */
export function markRows(rows: MarkInput[]) {
  let score = 0;
  let max = 0;
  const out = rows.map((r) => {
    max += r.marks;
    const text = (r.answer_text ?? "").trim();
    if (r.type === "theory") return { question_id: r.question_id, awarded_marks: null as number | null, needs_review: text !== "" };
    const right = Boolean(r.correct_answer) && isCorrect(text, r.correct_answer as string);
    if (right) score += r.marks;
    return { question_id: r.question_id, awarded_marks: right ? r.marks : 0, needs_review: false };
  });
  return { rows: out, score, max };
}
