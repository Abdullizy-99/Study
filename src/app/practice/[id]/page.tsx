import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Battery, CheckCircle2, ChevronDown, Clock, Download, EyeOff, FileText, ListChecks, Plus, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PracticeHeader } from "@/components/practice-header";
import { PracticeMissedButton } from "@/components/practice-missed-button";
import { PracticeRunner } from "@/components/practice-runner";
import { RedoPracticeButton } from "@/components/redo-practice-button";
import { ResultCardDownload } from "@/components/result-card-download";
import { StartPracticeButton } from "@/components/start-practice-button";
import { isCorrect } from "@/lib/marking";
import { questionTypeLabels, type QuestionType } from "@/lib/mock-data";
import { MAX_LEAVES } from "@/lib/questions";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireKeys, requireStudent } from "@/lib/practice-gate";

/** Shown instead of the generic 404 when the lookup below hit a real database error (as
 * opposed to the row simply not existing) - most often a column this page asks for that
 * doesn't exist yet because supabase/schema.sql hasn't been run, or hasn't been re-run since
 * it last changed. Re-running it is always safe; it never touches existing rows. */
function LoadError({ message }: { message: string }) {
  return (
    <div className="min-h-screen">
      <PracticeHeader />
      <main className="mx-auto max-w-xl px-4 py-10 sm:px-6">
        <Link href="/practice" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to practice
        </Link>
        <Card className="mt-6">
          <CardContent className="space-y-3 p-6 text-center sm:p-8">
            <AlertTriangle className="mx-auto h-8 w-8 text-destructive" />
            <h1 className="text-lg font-bold">Could not load this practice test</h1>
            <p className="text-sm text-muted-foreground">{message}</p>
            <p className="text-sm text-muted-foreground">
              If you&apos;re the site owner: make sure <code>supabase/schema.sql</code> has been run in your Supabase project (SQL Editor -&gt; paste the file -&gt; Run) - running it again is
              always safe and never touches existing rows.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export const dynamic = "force-dynamic";

type SetRow = {
  id: string;
  account_id: string;
  title: string;
  subject: string | null;
  status: "pending" | "ready" | "submitted";
  time_limit_minutes: number;
  started_at: string | null;
  submitted_at: string | null;
  score: number | null;
  max_score: number | null;
  source_notes: string | null;
};
type QuestionRow = {
  id: string;
  position: number;
  type: QuestionType;
  text: string;
  options: string[] | null;
  correct_answer: string | null;
  marking_guide: string | null;
  marks: number;
  answer_text: string | null;
  awarded_marks: number | null;
  ai_feedback: string | null;
};

export default async function PracticeSetPage({ params }: { params: { id: string } }) {
  const student = await requireStudent();
  await requireKeys(student.id);

  const admin = createAdminClient();
  const { data: setData, error: setError } = await admin
    .from("practice_sets")
    .select("id, account_id, title, subject, status, time_limit_minutes, started_at, submitted_at, score, max_score, source_notes")
    .eq("id", params.id)
    .maybeSingle();
  if (setError) {
    console.error("PracticeSetPage: practice_sets lookup failed", setError);
    return <LoadError message={`Database said: ${setError.message}`} />;
  }
  const set = setData as SetRow | null;
  if (!set || set.account_id !== student.id) notFound();

  const { data: qData, error: qError } = await admin
    .from("practice_questions")
    .select("id, position, type, text, options, correct_answer, marking_guide, marks, answer_text, awarded_marks, ai_feedback")
    .eq("practice_set_id", set.id)
    .order("position");
  if (qError) {
    console.error("PracticeSetPage: practice_questions lookup failed", qError);
    return <LoadError message={`Database said: ${qError.message}`} />;
  }
  const questions = (qData ?? []) as QuestionRow[];

  // Nothing times out while a student is here reading this - the clock only starts once
  // they press Start, which is also the only thing that sets started_at at all.
  if (set.status === "pending") {
    return (
      <div className="min-h-screen">
        <PracticeHeader />
        <main className="mx-auto max-w-xl px-4 py-10 sm:px-6">
          <Link href="/practice" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Back to practice
          </Link>
          <Card className="mt-6">
            <CardContent className="space-y-6 p-6 text-center sm:p-8">
              <div>
                <h1 className="text-2xl font-bold tracking-tight">{set.title}</h1>
                {set.subject && <p className="mt-1 text-sm text-muted-foreground">{set.subject}</p>}
              </div>
              <div className="flex items-center justify-center gap-6 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <ListChecks className="h-4 w-4" /> {questions.length} questions
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4" /> {set.time_limit_minutes} minutes
                </span>
              </div>
              <p className="text-sm text-muted-foreground">
                Your questions are already written and waiting - nothing to generate again. The {set.time_limit_minutes}-minute clock only starts the moment you press Start, so there&apos;s no
                rush until then.
              </p>

              <div className="space-y-3 rounded-lg border bg-muted/40 p-4 text-left">
                <p className="text-sm font-semibold">Before you start</p>
                <ul className="space-y-2.5 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2.5">
                    <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                    <span>
                      Stay on this page once you start. Switching tabs/apps or minimizing your browser counts as leaving - do that <span className="font-semibold text-foreground">{MAX_LEAVES} times</span> and the
                      test submits itself automatically, the same as the timer running out.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                    <span>
                      The <span className="font-semibold text-foreground">{set.time_limit_minutes}-minute</span> clock cannot be paused once it starts, and it keeps running even if you leave.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Battery className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                    <span>Make sure your device is charged and your internet connection is steady before you press Start.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-foreground" />
                    <span>Opening this same test in another tab or browser takes it over there - only one place can answer at a time. You won&apos;t be able to change any answer once you finish.</span>
                  </li>
                </ul>
              </div>

              <StartPracticeButton practiceId={set.id} />
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  if (set.status === "ready") {
    // The student must not receive the correct answer or marking guide before they finish.
    const safe = questions.map((q) => ({ id: q.id, type: q.type, text: q.text, options: q.options, marks: q.marks }));
    const deadlineMs = new Date(set.started_at as string).getTime() + set.time_limit_minutes * 60_000;
    return <PracticeRunner practiceId={set.id} title={set.title} questions={safe} deadlineMs={deadlineMs} />;
  }

  const score = Number(set.score ?? 0);
  const max = Number(set.max_score ?? 0);
  const pct = max ? Math.round((score / max) * 100) : 0;
  const note = pct >= 80 ? "Strong result." : pct >= 50 ? "A solid start - some gaps to close." : "Worth another pass once you've reviewed this.";
  const dateLabel = new Date((set.submitted_at as string) ?? Date.now()).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });

  return (
    <div className="min-h-screen">
      <PracticeHeader />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <Link href="/practice" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back to practice
        </Link>

        <Card className="mt-6">
          <CardContent className="flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:justify-between sm:p-8 sm:text-left">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{set.title}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {questions.length} questions · {note}
              </p>
            </div>
            <div>
              <p className="text-4xl font-bold tabular-nums">
                {score} / {max}
              </p>
              <p className="text-sm font-medium text-muted-foreground">{pct}%</p>
            </div>
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <div>
              <h2 className="font-semibold">Download</h2>
              <p className="text-sm text-muted-foreground">A copy of your result and your full set of answers, in whichever format you need.</p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <ResultCardDownload studentName={student.full_name} title={set.title} subject={set.subject} score={score} maxScore={max} percent={pct} dateLabel={dateLabel} />
              <Button variant="outline" asChild>
                <a href={`/api/practice/${set.id}/export?format=pdf`}>
                  <Download /> PDF
                </a>
              </Button>
              <Button variant="outline" asChild>
                <a href={`/api/practice/${set.id}/export?format=docx`}>
                  <Download /> Word (.docx)
                </a>
              </Button>
              <Button variant="outline" asChild>
                <a href={`/api/practice/${set.id}/export?format=txt`}>
                  <FileText /> Text (.txt)
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <div>
              <h2 className="font-semibold">Want more practice on this?</h2>
            </div>
            <div className="space-y-2 border-b pb-4">
              <p className="text-sm text-muted-foreground">Only the questions you got wrong or skipped, as a short focused test - ready instantly, no AI needed.</p>
              <PracticeMissedButton practiceId={set.id} />
            </div>
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Or a whole new set of questions from the same notes - not the same test again, so there&apos;s nothing to just remember from last time.</p>
              <RedoPracticeButton practiceId={set.id} canRedo={Boolean(set.source_notes)} />
            </div>
          </CardContent>
        </Card>

        <details className="group mt-6">
          <summary className="flex w-full cursor-pointer list-none items-center justify-center gap-2 rounded-lg border border-input bg-card px-8 py-3.5 text-base font-semibold text-primary hover:bg-accent sm:w-auto">
            Check result
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
          </summary>

          <div className="mt-6 space-y-4">
            {questions.map((q, i) => {
              const given = (q.answer_text ?? "").trim();
              const right = q.type !== "theory" && Boolean(q.correct_answer) && isCorrect(given, q.correct_answer as string);
              return (
                <Card key={q.id}>
                  <CardContent className="space-y-3 p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-muted-foreground">
                      <span>
                        Question {i + 1} · {questionTypeLabels[q.type]}
                      </span>
                      <Badge variant={q.type === "theory" ? "secondary" : right ? "success" : "destructive"}>
                        {q.awarded_marks ?? 0} / {q.marks} marks
                      </Badge>
                    </div>
                    <p className="text-base font-semibold leading-snug">{q.text}</p>

                    <div className="space-y-1 text-sm">
                      <p className="text-muted-foreground">Your answer</p>
                      <p className={given ? "font-medium" : "italic text-muted-foreground"}>{given || "Not answered"}</p>
                    </div>

                    {q.type !== "theory" ? (
                      <div className="flex items-start gap-2 rounded-lg bg-muted px-3.5 py-2.5 text-sm">
                        {right ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />}
                        <span>
                          Correct answer: <span className="font-semibold">{q.correct_answer}</span>
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="rounded-lg bg-muted px-3.5 py-3 text-sm">
                          <p className="mb-1 font-semibold">Model answer</p>
                          <p>{q.marking_guide || "No marking guide was written for this question."}</p>
                        </div>
                        {q.ai_feedback && (
                          <div className="rounded-lg border px-3.5 py-3 text-sm">
                            <p className="mb-1 font-semibold">Feedback on your answer</p>
                            <p>{q.ai_feedback}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </details>

        <Button asChild size="lg" className="mt-8 w-full sm:w-auto">
          <Link href="/practice/new">
            <Plus /> New practice test
          </Link>
        </Button>
      </main>
    </div>
  );
}
