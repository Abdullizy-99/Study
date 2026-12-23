import Link from "next/link";
import { Flame, Plus, Settings2, Target, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeading } from "@/components/page-heading";
import { PracticeHeader } from "@/components/practice-header";
import { PracticeList } from "@/components/practice-list";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStudent } from "@/lib/practice-gate";

export const dynamic = "force-dynamic";

export type PracticeSetRow = {
  id: string;
  title: string;
  subject: string | null;
  status: string;
  score: number | null;
  max_score: number | null;
  created_at: string;
  submitted_at: string | null;
};

/** Counts consecutive calendar days (UTC) with at least one finished test, counting backward
 * from today. A day with nothing yet doesn't break a streak built on earlier days - only a
 * missed day does - so practicing "later today" never costs you the streak you already have. */
function computeStreak(submittedDates: string[]): number {
  const days = new Set(submittedDates.map((d) => d.slice(0, 10)));
  let streak = 0;
  const cursor = new Date();
  if (!days.has(cursor.toISOString().slice(0, 10))) cursor.setUTCDate(cursor.getUTCDate() - 1);
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export default async function PracticePage() {
  const student = await requireStudent();
  const { data } = await createAdminClient()
    .from("practice_sets")
    .select("id, title, subject, status, score, max_score, created_at, submitted_at")
    .eq("account_id", student.id)
    .order("created_at", { ascending: false });
  const sets = (data ?? []) as PracticeSetRow[];

  const finished = sets.filter((s) => s.status === "submitted");
  const streak = computeStreak(finished.map((s) => s.submitted_at).filter((d): d is string => Boolean(d)));
  const totalPct = finished.reduce((sum, s) => sum + (s.max_score ? (Number(s.score ?? 0) / Number(s.max_score)) * 100 : 0), 0);
  const avgPct = finished.length ? Math.round(totalPct / finished.length) : null;

  return (
    <div className="min-h-screen">
      <PracticeHeader />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <PageHeading
          title="Practice"
          description="Tests you made for yourself from your own notes - using your own AI keys."
          action={
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Button asChild variant="outline" className="w-full sm:w-auto">
                <Link href="/practice/keys">
                  <Settings2 /> Connect your AI
                </Link>
              </Button>
              <Button asChild className="w-full sm:w-auto">
                <Link href="/practice/new">
                  <Plus /> New practice test
                </Link>
              </Button>
            </div>
          }
        />

        {finished.length > 0 && (
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card>
              <CardContent className="flex items-center gap-3 p-4">
                <Flame className="h-8 w-8 shrink-0 text-warning" />
                <div>
                  <p className="text-2xl font-bold tabular-nums">{streak}</p>
                  <p className="text-sm text-muted-foreground">day{streak === 1 ? "" : "s"} streak</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center gap-3 p-4">
                <Trophy className="h-8 w-8 shrink-0 text-primary" />
                <div>
                  <p className="text-2xl font-bold tabular-nums">{avgPct}%</p>
                  <p className="text-sm text-muted-foreground">average score</p>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="flex items-center gap-3 p-4">
                <Target className="h-8 w-8 shrink-0 text-success" />
                <div>
                  <p className="text-2xl font-bold tabular-nums">{finished.length}</p>
                  <p className="text-sm text-muted-foreground">test{finished.length === 1 ? "" : "s"} finished</p>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {sets.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <Plus className="h-9 w-9 text-primary" />
              <p className="font-semibold">No practice tests yet</p>
              <p className="w-full max-w-sm text-sm text-muted-foreground">Upload your notes and make your first one. Questions come first, answers only once you finish.</p>
              <Button asChild className="mt-2">
                <Link href="/practice/new">
                  <Plus /> New practice test
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <PracticeList sets={sets} />
        )}
      </main>
    </div>
  );
}
