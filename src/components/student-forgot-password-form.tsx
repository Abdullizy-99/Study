"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { resetPassword } from "@/app/student/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TurnstileWidget } from "@/components/turnstile-widget";
import { formatSerialInput } from "@/lib/serial-format";

export function StudentForgotPasswordForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [serial, setSerial] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const captchaNeeded = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await resetPassword(name, serial, password, again, captchaToken);
      if (res.error) {
        setBusy(false);
        setCaptchaReset((n) => n + 1);
        return setError(res.error);
      }
      setBusy(false);
      setDone(true);
    } catch {
      setBusy(false);
      setCaptchaReset((n) => n + 1);
      setError("Could not reach the server. Check your internet and try again.");
    }
  }

  if (done) {
    return (
      <div className="space-y-4 text-center">
        <CheckCircle2 className="mx-auto h-8 w-8 text-success" />
        <p className="font-semibold">Your password has been changed.</p>
        <p className="text-sm text-muted-foreground">
          This also signs out any device that was still logged in with the old password. Log back in with your serial number and the new password.
        </p>
        <Button size="lg" className="w-full" onClick={() => router.push("/login")}>
          Go to log in
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Your full real name</Label>
        <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Abdullahi Musa" autoComplete="name" />
        <p className="text-xs text-muted-foreground">Exactly the name you registered with.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="serial">Serial number</Label>
        <Input
          id="serial"
          value={serial}
          onChange={(e) => setSerial(formatSerialInput(e.target.value))}
          placeholder="XXXX-XXXX-XXXX"
          autoComplete="username"
          className="font-mono text-lg tracking-wider"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">New password</Label>
        <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        <p className="text-xs text-muted-foreground">At least 8 characters.</p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="again">Type the new password again</Label>
        <Input id="again" type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" />
      </div>
      <TurnstileWidget onToken={setCaptchaToken} resetSignal={captchaReset} />
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3.5 py-2.5 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={busy || !name.trim() || serial.replace(/-/g, "").length !== 12 || !password || !again || (captchaNeeded && !captchaToken)}
      >
        {busy && <Loader2 className="animate-spin" />} Reset password
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Remembered it after all?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Back to log in
        </Link>
      </p>
    </form>
  );
}
