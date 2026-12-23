import Link from "next/link";
import { redirect } from "next/navigation";
import { KeyRound, UploadCloud, Timer, ShieldCheck, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";
import { Button } from "@/components/ui/button";
import { currentStudent } from "@/lib/student-auth";

export const dynamic = "force-dynamic";

const steps = [
  {
    title: "Connect a free AI key",
    body: "Add a Gemini, Groq, or OpenRouter key under your own account — each one free to get. It's yours alone; nothing is shared with other students.",
  },
  {
    title: "Upload or paste your notes",
    body: "A PDF, a photo of a textbook page, or text pasted straight from your notes all work the same way.",
  },
  {
    title: "Take the timed test",
    body: "No answers shown while you work. Submit — or let the clock run out — and it's marked immediately.",
  },
];

const features = [
  {
    icon: ShieldCheck,
    title: "Marked the moment you finish",
    body: "Multiple-choice, true/false, and fill-in answers are checked instantly. Theory and essay answers are graded by AI against a marking guide, with written feedback on each one.",
  },
  {
    icon: Timer,
    title: "A timer that's fair",
    body: "Time per question follows a fixed rule based on question type, set the moment your test is generated — never guessed or adjusted after the fact.",
  },
  {
    icon: UploadCloud,
    title: "Come back whenever you're ready",
    body: "A generated test waits on a \u201cReady?\u201d screen. The clock only starts the instant you press Start, so there's no rush to begin right away.",
  },
  {
    icon: KeyRound,
    title: "Your own AI, your own quota",
    body: "Every key you add is encrypted and used only for your own tests, so you're never competing with other students for the same free limit.",
  },
];

export default async function Home() {
  const student = await currentStudent().catch(() => null);
  if (student) redirect("/dashboard");

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost">
              <Link href="/login">Log in</Link>
            </Button>
            <Button asChild>
              <Link href="/register">Sign up</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="max-w-2xl">
            <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              Turn your own notes into a timed test you haven&apos;t seen the answers to
            </h1>
            <p className="mt-5 text-lg text-muted-foreground">
              Upload what you&apos;ve been studying, and StudyAI writes a practice exam from it using
              your own free AI key. Answer against the clock, submit, then see exactly what you got
              right and what to go back and review.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href="/register">Create your free account</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/login">Log in</Link>
              </Button>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Free for your first month — no card needed to start. Details below.
            </p>
          </div>
        </section>

        {/* How it works */}
        <section className="border-t bg-card">
          <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
            <h2 className="text-2xl font-bold tracking-tight">How it works</h2>
            <div className="mt-10 grid gap-10 sm:grid-cols-3 sm:gap-8">
              {steps.map((step, i) => (
                <div key={step.title}>
                  <span className="text-sm font-bold text-primary">{i + 1}</span>
                  <h3 className="mt-2 text-lg font-semibold tracking-tight">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
          <h2 className="text-2xl font-bold tracking-tight">What you get</h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-2">
            {features.map((feature) => (
              <div key={feature.title} className="flex gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
                  <feature.icon className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-semibold tracking-tight">{feature.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{feature.body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing / trial notice */}
        <section className="border-t bg-card">
          <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-xs font-semibold text-success">
              <Sparkles className="h-3.5 w-3.5" />
              Free for your first month
            </span>
            <h2 className="mt-4 text-2xl font-bold tracking-tight">Try it for 30 days before you decide</h2>
            <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
              Every new account can use StudyAI fully, free, for the first month from the day you sign
              up. Study with it the way you actually would, and see for yourself whether it&apos;s
              worth keeping around.
            </p>
            <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
              After that first month, staying active costs{" "}
              <span className="font-semibold text-foreground">₦1,000 a month</span>. That&apos;s the
              whole plan — we&apos;re telling you now, upfront, so there&apos;s nothing sprung on you
              later.
            </p>
            <Button asChild size="lg" className="mt-7">
              <Link href="/register">Start your free month</Link>
            </Button>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
