"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, Loader2, MonitorSmartphone } from "lucide-react";
import { checkSession, claimSession, reportLeave, submitPractice } from "@/app/practice/actions";
import { AnswerArea, type ExamQuestion } from "@/components/answer-area";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { questionTypeLabels } from "@/lib/mock-data";
import { MAX_LEAVES } from "@/lib/questions";
import { cn } from "@/lib/utils";

const CHECK_EVERY_MS = 8000;

/** Timed and single-session, but otherwise hands-off: no copy/paste blocking, since the
 * student is only testing themselves. Two things ARE watched while a test is "ready":
 * whether it gets opened in a second tab or browser (session_token in the database), and
 * how many times this tab is left (visibility/leave_count) - MAX_LEAVES leaves submits it the
 * same way the timer running out does. */
export function PracticeRunner({
  practiceId,
  title,
  questions,
  deadlineMs,
}: {
  practiceId: string;
  title: string;
  questions: ExamQuestion[];
  deadlineMs: number;
}) {
  const router = useRouter();
  const storageKey = `practice-answers:${practiceId}`;
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = window.localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [token, setToken] = useState<string | null>(null);
  const [takenOver, setTakenOver] = useState(false);
  const [leaveCount, setLeaveCount] = useState(0);
  const [leaveMax, setLeaveMax] = useState(MAX_LEAVES);
  const [autoReason, setAutoReason] = useState<"time" | "leaves" | null>(null);
  const [reclaimTick, setReclaimTick] = useState(0);
  const answersRef = useRef(answers);
  const autoSubmitted = useRef(false);
  answersRef.current = answers;

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(answers));
    } catch {
      // Private browsing or a full storage quota: answers still work, just without the local backup.
    }
  }, [answers, storageKey]);

  const remainingMs = Math.max(0, deadlineMs - now);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const timeLabel = `${Math.floor(remainingSec / 60)}:${(remainingSec % 60).toString().padStart(2, "0")}`;
  const urgent = remainingMs > 0 && remainingMs <= 2 * 60_000;
  const timeUp = remainingMs <= 0;

  const finish = useCallback(
    async (reason: "time" | "leaves" | null) => {
      setAutoReason(reason);
      setSubmitting(true);
      setSubmitError(null);
      const res = await submitPractice(practiceId, answersRef.current).catch(() => ({ error: "Could not reach the server. Check your connection and try again." }));
      // "Already submitted" only ever means an earlier attempt of this exact submit went
      // through (a slow connection retried, or this tab came back from the background and
      // re-ran the check) - that's a success, not a failure, so go see the result either way.
      if (res.error && !/already submitted/i.test(res.error)) {
        setSubmitting(false);
        setSubmitError(res.error);
        return;
      }
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Nothing to clean up if storage was never available.
      }
      router.replace(`/practice/${practiceId}`);
      router.refresh();
    },
    [practiceId, router, storageKey]
  );

  // Claim this tab as the active session for this test, and re-claim whenever "Continue
  // here" is pressed after being taken over. Then poll to notice if some other tab/browser
  // claims it instead.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    async function start() {
      const res = await claimSession(practiceId).catch(() => ({ error: "offline" }) as const);
      if (cancelled) return;
      if (!("token" in res) || !res.token) return; // already submitted elsewhere, or offline - the timer/submit flow covers the rest
      setToken(res.token);
      setTakenOver(false);
      timer = setInterval(async () => {
        const check = await checkSession(practiceId, res.token!).catch((): Awaited<ReturnType<typeof checkSession>> => ({ active: true }));
        if (cancelled) return;
        if (check.submitted) {
          router.replace(`/practice/${practiceId}`);
          router.refresh();
          return;
        }
        if (!check.active) {
          setTakenOver(true);
          if (timer) clearInterval(timer);
        }
      }, CHECK_EVERY_MS);
    }
    start();
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
    // "reclaim" below bumps a counter to intentionally re-run this whole effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [practiceId, reclaimTick]);

  async function reclaim() {
    setReclaimTick((n) => n + 1);
  }

  // Counts leaving the tab (another app, another tab, minimized) - not blurring to click
  // somewhere else on the very same page, which "visibilitychange" does not fire for.
  useEffect(() => {
    async function onVisibility() {
      if (document.visibilityState !== "hidden" || takenOver) return;
      const res = await reportLeave(practiceId).catch((): Awaited<ReturnType<typeof reportLeave>> => ({}));
      if (typeof res.count === "number") {
        setLeaveCount(res.count);
        if (res.max) setLeaveMax(res.max);
      }
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [practiceId, takenOver]);

  useEffect(() => {
    if (takenOver || autoSubmitted.current) return;
    if (timeUp) {
      autoSubmitted.current = true;
      finish("time");
    } else if (leaveCount >= leaveMax) {
      autoSubmitted.current = true;
      finish("leaves");
    }
  }, [timeUp, leaveCount, leaveMax, takenOver, finish]);

  const q = questions[index];
  const answered = (id: string) => Boolean(answers[id]?.trim());
  const unanswered = questions.filter((x) => !answered(x.id)).length;
  const isLast = index === questions.length - 1;

  return (
    <div className="min-h-screen pb-24 sm:pb-8">
      <header className="sticky top-0 z-10 border-b bg-card">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-3 sm:h-16 sm:px-6">
          <p className="truncate text-base font-bold sm:text-lg">{title}</p>
          <div className="flex shrink-0 items-center gap-2">
            {leaveCount > 0 && (
              <span className="hidden rounded-full bg-muted px-3 py-1.5 text-xs font-semibold text-muted-foreground sm:inline" title={`Left the page ${leaveCount} of ${leaveMax} times - it submits automatically at ${leaveMax}`}>
                Left {leaveCount}/{leaveMax}
              </span>
            )}
            <div
              role="timer"
              aria-label={`${timeLabel} left`}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold tabular-nums sm:text-base",
                urgent ? "bg-destructive/10 text-destructive" : "bg-muted text-foreground"
              )}
            >
              <Clock className="h-4 w-4" />
              {timeLabel}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[1fr_300px]">
        <Card>
          <CardContent className="space-y-6 p-5 sm:p-8">
            <div className="space-y-3">
              <p className="text-sm font-semibold text-muted-foreground">
                Question {index + 1} of {questions.length} · {questionTypeLabels[q.type]}
              </p>
              <Progress value={((index + 1) / questions.length) * 100} aria-label="Practice progress" />
            </div>

            <h1 className="text-xl font-semibold leading-snug sm:text-2xl">{q.text}</h1>

            <AnswerArea key={q.id} q={q} value={answers[q.id] ?? ""} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} />

            <div className="hidden justify-between border-t pt-6 sm:flex">
              {index > 0 ? (
                <Button variant="outline" onClick={() => setIndex(index - 1)}>
                  Previous
                </Button>
              ) : (
                <span />
              )}
              {!isLast ? <Button onClick={() => setIndex(index + 1)}>Next</Button> : <Button onClick={() => setConfirming(true)}>Finish</Button>}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:sticky lg:top-20">
          <CardContent className="space-y-5 p-5 sm:p-6">
            <h2 className="font-semibold">Questions</h2>
            <nav aria-label="Question navigator" className="grid grid-cols-6 gap-2 sm:grid-cols-5">
              {questions.map((x, i) => {
                const isCurrent = i === index;
                const isAnswered = answered(x.id);
                return (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={`Go to question ${i + 1}${isAnswered ? ", answered" : ""}`}
                    aria-current={isCurrent ? "step" : undefined}
                    className={cn(
                      "grid h-11 place-items-center rounded-lg border text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isAnswered && "border-primary bg-primary text-primary-foreground",
                      !isAnswered && "bg-card hover:bg-accent",
                      isCurrent && "border-[3px] border-primary",
                      isCurrent && !isAnswered && "text-primary"
                    )}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </nav>
            {leaveCount > 0 && (
              <p className="text-xs font-medium text-muted-foreground sm:hidden">
                Left the page {leaveCount} of {leaveMax} times - it submits automatically at {leaveMax}.
              </p>
            )}

            <Button size="lg" className="hidden w-full sm:flex" onClick={() => setConfirming(true)}>
              Finish and see my answers
            </Button>
            {submitError && !confirming && (
              <p role="alert" className="rounded-lg bg-destructive/10 px-3.5 py-2.5 text-sm font-medium text-destructive">
                {submitError}
              </p>
            )}
          </CardContent>
        </Card>
      </main>

      {/* Thumb-reach controls on small screens, instead of making them scroll to the bottom of the card. */}
      <div className="fixed inset-x-0 bottom-0 z-10 flex gap-2 border-t bg-card p-3 sm:hidden">
        {index > 0 ? (
          <Button variant="outline" className="flex-1" onClick={() => setIndex(index - 1)}>
            Previous
          </Button>
        ) : (
          <div className="flex-1" />
        )}
        {!isLast ? (
          <Button className="flex-1" onClick={() => setIndex(index + 1)}>
            Next
          </Button>
        ) : (
          <Button className="flex-1" onClick={() => setConfirming(true)}>
            Finish
          </Button>
        )}
      </div>

      {confirming && (
        <ConfirmDialog
          title="Finish this practice test?"
          text={
            unanswered > 0
              ? `${unanswered} question${unanswered === 1 ? " is" : "s are"} not answered yet. You can go back and finish them, or finish now. You won't be able to change your answers after this.`
              : "You won't be able to change your answers after this."
          }
          confirmLabel="Yes, finish"
          busy={submitting}
          error={submitError}
          onConfirm={() => finish(null)}
          onCancel={() => setConfirming(false)}
        />
      )}

      {takenOver && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-background/95 p-4 backdrop-blur-sm">
          <div className="max-w-sm space-y-4 rounded-xl border bg-card p-6 text-center shadow-sm">
            <MonitorSmartphone className="mx-auto h-8 w-8 text-primary" />
            <p className="font-semibold">This test is now open somewhere else</p>
            <p className="text-sm text-muted-foreground">Only one tab or browser can stay active at a time. Your answers here are safe, but this one is paused.</p>
            <Button className="w-full" onClick={reclaim}>
              Continue here instead
            </Button>
          </div>
        </div>
      )}

      {autoReason && !takenOver && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-background/90 p-4 backdrop-blur-sm">
          {submitting ? (
            <div className="flex items-center gap-3 rounded-xl border bg-card px-6 py-4 shadow-sm">
              <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" />
              <p className="font-semibold">{autoReason === "leaves" ? "You left too many times - submitting your answers..." : "Time's up - submitting your answers..."}</p>
            </div>
          ) : (
            <div className="max-w-sm space-y-4 rounded-xl border bg-card p-6 text-center shadow-sm">
              <p className="font-semibold">{autoReason === "leaves" ? "You left too many times, and this couldn't be submitted" : "Time was up, and this couldn't be submitted"}</p>
              {submitError && <p className="text-sm text-muted-foreground">{submitError}</p>}
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" asChild>
                  <Link href="/practice">Go to Practice</Link>
                </Button>
                <Button className="flex-1" onClick={() => finish(autoReason)}>
                  Try again
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
