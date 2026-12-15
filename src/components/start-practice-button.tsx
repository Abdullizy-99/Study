"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, PlayCircle } from "lucide-react";
import { startPractice } from "@/app/practice/actions";
import { Button } from "@/components/ui/button";

export function StartPracticeButton({ practiceId }: { practiceId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleStart() {
    setBusy(true);
    setError(null);
    const res = await startPractice(practiceId).catch(() => ({ error: "Could not reach the server. Check your connection and try again." }));
    if (res.error) {
      setBusy(false);
      setError(res.error);
      return;
    }
    // Same URL shows the runner once the server has status = 'ready' - no new route needed.
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <Button size="lg" className="w-full" onClick={handleStart} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <PlayCircle />}
        {busy ? "Starting..." : "Start"}
      </Button>
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3.5 py-2.5 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
