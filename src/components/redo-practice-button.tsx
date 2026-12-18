"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RedoPracticeButton({ practiceId, canRedo }: { practiceId: string; canRedo: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/practice/redo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ practiceId }) });
      const json = await res.json();
      if (!res.ok || json.error) {
        setBusy(false);
        return setError(json.error || "Could not write new questions. Try again.");
      }
      router.push(`/practice/${json.practiceId}`);
    } catch {
      setBusy(false);
      setError("Could not reach the server. Check your internet and try again.");
    }
  }

  if (!canRedo) {
    return <p className="text-xs text-muted-foreground">This test was made before notes were saved for redoing, so a fresh set can&apos;t be written from it - start a new one instead.</p>;
  }

  return (
    <div className="space-y-2">
      <Button variant="outline" onClick={handleClick} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} {busy ? "Writing new questions..." : "Redo with new questions"}
      </Button>
      {busy && <p className="text-xs text-muted-foreground">Same material, a brand new set of questions - this can take up to a minute.</p>}
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3.5 py-2.5 text-sm font-medium text-destructive">
          {error}{" "}
          {/add.*keys/i.test(error) && (
            <Link href="/practice/keys" className="font-semibold underline underline-offset-2">
              Connect your AI
            </Link>
          )}
        </p>
      )}
    </div>
  );
}
