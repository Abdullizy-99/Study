"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoreVertical, Trash2 } from "lucide-react";
import { deletePracticeSet } from "@/app/practice/actions";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** Every row in the practice list is itself a big clickable link to that test, so this has to
 * stop its own clicks (both the trigger and the portaled menu content, which React still
 * bubbles events through logically even though it renders outside the link in the DOM) from
 * also firing that link's navigation - preventDefault blocks the actual navigation and
 * stopPropagation keeps it from reaching the link's own click handler at all. */
function stopRowLink(e: React.SyntheticEvent) {
  e.preventDefault();
  e.stopPropagation();
}

export function PracticeRowMenu({ practiceId, title }: { practiceId: string; title: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setBusy(true);
    setError(null);
    try {
      const res = await deletePracticeSet(practiceId);
      if (res.error) {
        setBusy(false);
        return setError(res.error);
      }
      setConfirming(false);
      setBusy(false);
      router.refresh();
    } catch {
      setBusy(false);
      setError("Could not reach the server. Check your internet and try again.");
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" aria-label={`More actions for ${title}`} onClick={stopRowLink}>
            <MoreVertical className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onClick={stopRowLink}>
          <DropdownMenuItem destructive onSelect={() => setConfirming(true)}>
            <Trash2 className="h-4 w-4" /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {confirming && (
        <ConfirmDialog
          title="Delete this practice test?"
          text={`"${title}" and all its questions and answers will be gone for good. This can't be undone.`}
          confirmLabel="Yes, delete"
          danger
          busy={busy}
          error={error}
          onConfirm={handleDelete}
          onCancel={() => {
            if (busy) return;
            setConfirming(false);
            setError(null);
          }}
        />
      )}
    </>
  );
}
