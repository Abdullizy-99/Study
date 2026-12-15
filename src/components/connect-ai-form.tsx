"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, ChevronDown, Loader2 } from "lucide-react";
import { forgetAllKeys, forgetKey, saveKeys } from "@/app/practice/keys-actions";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { KeyStatus } from "@/lib/student-ai-keys";

type ProviderId = "gemini" | "groq" | "openrouter";

const PROVIDERS: { id: ProviderId; label: string; site: string; url: string; steps: string[]; note?: string }[] = [
  {
    id: "gemini",
    label: "Gemini API key",
    site: "aistudio.google.com",
    url: "https://aistudio.google.com/apikey",
    steps: ["Go to aistudio.google.com and sign in with any Google account.", "Click \"Get API key\", then \"Create API key\".", "Copy it and paste it below."],
    note: "Free, no card needed. Only Gemini can read scanned PDFs and photos - typed documents work fine without it.",
  },
  {
    id: "groq",
    label: "Groq API key",
    site: "console.groq.com",
    url: "https://console.groq.com/keys",
    steps: ["Go to console.groq.com and sign in.", "Open \"API Keys\", then \"Create API Key\".", "Copy it and paste it below."],
    note: "Free, no card needed.",
  },
  {
    id: "openrouter",
    label: "OpenRouter API key",
    site: "openrouter.ai",
    url: "https://openrouter.ai/keys",
    steps: ["Go to openrouter.ai and sign in.", "Open \"Keys\", then \"Create Key\".", "Copy it and paste it below."],
    note: "Comes with some free credits; after that it's pay-as-you-go, so check its pricing page.",
  },
];

export function ConnectAIForm({ initialStatus }: { initialStatus: KeyStatus }) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [editing, setEditing] = useState<Record<ProviderId, boolean>>({
    gemini: !initialStatus.gemini,
    groq: !initialStatus.groq,
    openrouter: !initialStatus.openrouter,
  });
  const [values, setValues] = useState<Record<ProviderId, string>>({ gemini: "", groq: "", openrouter: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [confirmingForgetAll, setConfirmingForgetAll] = useState(false);

  const filledCount = PROVIDERS.filter((p) => (editing[p.id] ? values[p.id].trim().length > 0 : status[p.id])).length;
  const canSave = filledCount >= 2;

  async function handleSave() {
    setError(null);
    const fields: Partial<Record<ProviderId, string>> = {};
    for (const p of PROVIDERS) if (editing[p.id] && values[p.id].trim()) fields[p.id] = values[p.id].trim();
    if (Object.keys(fields).length === 0) return;
    setBusy(true);
    const res = await saveKeys(fields);
    setBusy(false);
    if (res.error) return setError(res.error);
    setStatus((s) => ({ ...s, ...Object.fromEntries(Object.keys(fields).map((k) => [k, true])) }));
    setEditing((e) => ({ ...e, ...Object.fromEntries(Object.keys(fields).map((k) => [k, false])) }));
    setValues((v) => ({ ...v, ...Object.fromEntries(Object.keys(fields).map((k) => [k, ""])) }));
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 3000);
    router.refresh();
  }

  async function handleForgetOne(id: ProviderId) {
    setError(null);
    const res = await forgetKey(id);
    if (res.error) return setError(res.error);
    setStatus((s) => ({ ...s, [id]: false }));
    setEditing((e) => ({ ...e, [id]: true }));
  }

  async function handleForgetAll() {
    setBusy(true);
    const res = await forgetAllKeys();
    setBusy(false);
    setConfirmingForgetAll(false);
    if (res.error) return setError(res.error);
    setStatus({ gemini: false, groq: false, openrouter: false });
    setEditing({ gemini: true, groq: true, openrouter: true });
    setValues({ gemini: "", groq: "", openrouter: "" });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-6 p-6 sm:p-8">
          <p className="text-sm text-muted-foreground">
            StudyAI writes your practice questions using AI, and each student brings their own free key so everyone gets their own quota. Add at least <strong>2 of the 3</strong> below to continue - you don&apos;t need all three.
          </p>

          {PROVIDERS.map((p) => {
            const isSaved = status[p.id] && !editing[p.id];
            return (
              <div key={p.id} className="space-y-2 border-t pt-6 first:border-t-0 first:pt-0">
                <Label htmlFor={p.id}>{p.label}</Label>
                {isSaved ? (
                  <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted px-3.5 py-2.5">
                    <span className="flex items-center gap-2 text-sm font-medium text-success">
                      <CheckCircle2 className="h-4 w-4" /> Saved
                    </span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setEditing((e) => ({ ...e, [p.id]: true }))}>
                      Replace
                    </Button>
                  </div>
                ) : (
                  <Input
                    id={p.id}
                    value={values[p.id]}
                    onChange={(e) => setValues((v) => ({ ...v, [p.id]: e.target.value }))}
                    placeholder="Paste your key here"
                    className="font-mono text-sm"
                    autoComplete="off"
                    spellCheck={false}
                  />
                )}
                {status[p.id] && editing[p.id] && (
                  <button type="button" onClick={() => setEditing((e) => ({ ...e, [p.id]: false }))} className="text-xs font-medium text-muted-foreground underline-offset-2 hover:underline">
                    Cancel - keep the one already saved
                  </button>
                )}

                <details className="group rounded-lg border bg-background">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 text-sm font-medium text-primary">
                    Where do I get this?
                    <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="space-y-2 border-t px-3.5 py-3 text-sm text-muted-foreground">
                    <ol className="list-decimal space-y-1 pl-4">
                      {p.steps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                    {p.note && <p>{p.note}</p>}
                    <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-block font-semibold text-primary hover:underline">
                      Open {p.site} ↗
                    </a>
                  </div>
                </details>

                {status[p.id] && !editing[p.id] && (
                  <button type="button" onClick={() => handleForgetOne(p.id)} className="text-xs font-medium text-destructive underline-offset-2 hover:underline">
                    Remove this key
                  </button>
                )}
              </div>
            );
          })}

          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3.5 py-2.5 text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          {justSaved && (
            <p role="status" className="rounded-lg bg-success/10 px-3.5 py-2.5 text-sm font-medium text-success">
              Saved. Your keys are encrypted and only ever used for your own practice tests.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-6">
            <p className={cn("text-sm font-medium", canSave ? "text-success" : "text-muted-foreground")}>
              {filledCount} of 3 added{canSave ? " - you're good to go" : " - add at least 2 to continue"}
            </p>
            <Button size="lg" onClick={handleSave} disabled={!canSave || busy}>
              {busy && <Loader2 className="animate-spin" />}
              Save keys
            </Button>
          </div>
        </CardContent>
      </Card>

      {(status.gemini || status.groq || status.openrouter) && (
        <button type="button" onClick={() => setConfirmingForgetAll(true)} className="text-sm font-medium text-destructive underline-offset-2 hover:underline">
          Forget all my keys
        </button>
      )}

      {confirmingForgetAll && (
        <ConfirmDialog
          title="Forget all your keys?"
          text="You'll need to add at least 2 again before you can make a new practice test."
          confirmLabel="Yes, forget them"
          danger
          busy={busy}
          error={null}
          onConfirm={handleForgetAll}
          onCancel={() => setConfirmingForgetAll(false)}
        />
      )}
    </div>
  );
}
