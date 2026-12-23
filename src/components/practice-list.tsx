"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import type { PracticeSetRow } from "@/app/practice/page";
import { PracticeRowMenu } from "@/components/practice-row-menu";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type StatusFilter = "all" | "finished" | "unfinished";

export function PracticeList({ sets }: { sets: PracticeSetRow[] }) {
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("all");
  const [status, setStatus] = useState<StatusFilter>("all");

  const subjects = useMemo(() => {
    const seen = new Set<string>();
    for (const s of sets) if (s.subject) seen.add(s.subject);
    return Array.from(seen).sort((a, b) => a.localeCompare(b));
  }, [sets]);

  const filtered = sets.filter((s) => {
    if (status === "finished" && s.status !== "submitted") return false;
    if (status === "unfinished" && s.status === "submitted") return false;
    if (subject !== "all" && s.subject !== subject) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      if (!s.title.toLowerCase().includes(q) && !(s.subject ?? "").toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const showFilters = sets.length > 4 || subjects.length > 0;

  return (
    <div className="space-y-4">
      {showFilters && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by title or subject" className="pl-9" />
          </div>
          {subjects.length > 0 && (
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="h-11 w-full rounded-lg border border-input bg-background px-3.5 text-sm sm:w-48"
              aria-label="Filter by subject"
            >
              <option value="all">All subjects</option>
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            className="h-11 w-full rounded-lg border border-input bg-background px-3.5 text-sm sm:w-44"
            aria-label="Filter by status"
          >
            <option value="all">All</option>
            <option value="finished">Finished</option>
            <option value="unfinished">Not finished</option>
          </select>
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">No practice tests match that search.</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((s) => {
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
                    <div className="flex items-center gap-1">
                      <div className="text-right">
                        {done ? (
                          <p className="text-xl font-bold tabular-nums">
                            {s.score ?? 0} / {s.max_score ?? 0} <span className="text-sm font-medium text-muted-foreground">{pct}%</span>
                          </p>
                        ) : (
                          <Badge variant="warning">Not finished</Badge>
                        )}
                      </div>
                      <PracticeRowMenu practiceId={s.id} title={s.title} />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
