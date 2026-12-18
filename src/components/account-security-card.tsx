"use client";
import { useState } from "react";
import { MonitorSmartphone, ShieldCheck } from "lucide-react";
import { signOutOtherDevices } from "@/app/practice/settings-actions";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { summarizeUserAgent } from "@/lib/user-agent";
import type { LoginEvent } from "@/lib/student-auth";

function formatWhen(iso: string) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function AccountSecurityCard({ events }: { events: LoginEvent[] }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleConfirm() {
    setBusy(true);
    setError(null);
    const res = await signOutOtherDevices();
    setBusy(false);
    if (res.error) return setError(res.error);
    setConfirming(false);
    setDone(true);
    setTimeout(() => setDone(false), 4000);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">Not sure if you&apos;re still logged in somewhere else?</p>
          <p className="text-sm text-muted-foreground">This signs out every device except the one you&apos;re using right now.</p>
        </div>
        <Button variant="outline" onClick={() => setConfirming(true)}>
          <ShieldCheck /> Sign out other devices
        </Button>
      </div>

      {done && (
        <p role="status" className="rounded-lg bg-success/10 px-3.5 py-2.5 text-sm font-medium text-success">
          Done. Every other device has been signed out.
        </p>
      )}

      <div>
        <p className="mb-2 text-sm font-semibold">Recent sign-ins</p>
        {events.length === 0 ? (
          <p className="text-sm text-muted-foreground">No sign-ins recorded yet.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {events.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3.5 py-2.5 text-sm">
                <span className="flex items-center gap-2">
                  <MonitorSmartphone className="h-4 w-4 shrink-0 text-muted-foreground" />
                  {summarizeUserAgent(e.user_agent)}
                </span>
                <span className="text-right text-muted-foreground">
                  {formatWhen(e.created_at)}
                  {e.ip && <span className="ml-2 break-all font-mono text-xs">{e.ip}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-muted-foreground">Don&apos;t recognize one of these? Change your password above - that signs every device but this one out immediately.</p>
      </div>

      {confirming && (
        <ConfirmDialog
          title="Sign out of all other devices?"
          text="Any other browser or phone currently logged into your account will be signed out right away. This one stays logged in."
          confirmLabel="Yes, sign them out"
          busy={busy}
          error={error}
          onConfirm={handleConfirm}
          onCancel={() => {
            setConfirming(false);
            setError(null);
          }}
        />
      )}
    </div>
  );
}
