import Link from "next/link";
import { FileQuestion, Plus, Settings2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeading } from "@/components/page-heading";
import { PracticeHeader } from "@/components/practice-header";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireStudent } from "@/lib/practice-gate";

export const dynamic = "force-dynamic";

type Row = { id: string; title: string; subject: string | null; status: string; score: number | null; max_score: number | null; created_at: string };

export default async function PracticePage() {
  const student = await requireStudent();
  const { data } = await createAdminClient()
    .from("practice_sets")
    .select("id, title, subject, status, score, max_score, created_at")
    .eq("account_id", student.id)
    .order("created_at", { ascending: false });
  const sets = (data ?? []) as Row[];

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

        {sets.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 px-6 py-12 text-center">
              <FileQuestion className="h-9 w-9 text-primary" />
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
          <div className="space-y-3">
            {sets.map((s) => {
              const done = s.status === "submitted";
              const pct = done && s.max_score ? Math.round((Number(s.score ?? 0) / Number(s.max_score)) * 100) : 0;
              return (
                <Link key={s.id} href={`/practice/${s.id}`} className="block">
                  <Card className="transition-colors hover:bg-accent/50">
                    <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                      <div>
                        <p className="font-semibold">{s.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {s.subject ? `${s.subject} · ` : ""}
                          {new Date(s.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                        </p>
                      </div>
                      <div className="text-right">
                        {done ? (
                          <p className="text-xl font-bold tabular-nums">
                            {s.score ?? 0} / {s.max_score ?? 0} <span className="text-sm font-medium text-muted-foreground">{pct}%</span>
                          </p>
                        ) : (
                          <Badge variant="warning">Not finished</Badge>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
