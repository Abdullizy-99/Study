"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ListX, Loader2 } from "lucide-react";
import { practiceMissed } from "@/app/practice/actions";
import { Button } from "@/components/ui/button";

export function PracticeMissedButton({ practiceId }: { practiceId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setBusy(true);
    setError(null);
    try {
      const res = await practiceMissed(practiceId);
      if (res.error) {
        setBusy(false);
        return setError(res.error);
      }
      router.push(`/practice/${res.practiceId}`);
    } catch {
      setBusy(false);
      setError("Could not reach the server. Check your internet and try again.");
    }
  }

  return (
    <div className="space-y-2">
      <Button variant="outline" onClick={handleClick} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <ListX />} Practice just what I missed
      </Button>
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3.5 py-2.5 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
