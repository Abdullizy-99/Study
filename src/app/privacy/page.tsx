import Link from "next/link";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";

export const metadata = { title: "Privacy Policy - StudyAI" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-2 space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-5xl items-center px-4 sm:px-6">
          <Logo />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: December 7, 2026</p>

        <div className="mt-6 rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm text-warning">
          This accurately describes what this codebase actually collects and sends, but it isn&apos;t finished legal
          advice - have someone who can give legal advice in Nigeria check it before relying on it for real,
          particularly because this app is used by students, some of whom may be minors, which can trigger
          extra rules under Nigeria&apos;s NDPA (and the EU/UK GDPR or US COPPA too, if students outside Nigeria ever
          use it).
        </div>

        <Section title="1. Who this is">
          <p>StudyAI is operated by Amodu Abdullahi (LASUED), contact abdullahiamodu819@gmail.com.</p>
        </Section>

        <Section title="2. What we collect">
          <p><strong className="text-foreground">Account details:</strong> the full name you register with, a
            system-generated serial number (what you actually log in with), and a password (stored only as a
            salted hash, never in plain text).</p>
          <p><strong className="text-foreground">Your own AI key(s):</strong> if you connect a Gemini, Groq and/or
            OpenRouter key under &quot;Connect your AI&quot;, it is encrypted before it is stored and is only ever
            decrypted on our server, immediately before using it to generate or mark one of your own practice
            tests. It is never shown back to you in full once saved, and is never used for anyone else&apos;s
            practice test.</p>
          <p><strong className="text-foreground">Practice test content:</strong> the text you upload or paste to
            generate a practice test (the original file itself is not stored - only the extracted text), the
            questions generated from it, the answers you give, and your score.</p>
          <p><strong className="text-foreground">Technical data:</strong> IP address and basic request information
            that any web server sees.</p>
        </Section>

        <Section title="3. Cookies">
          <p>
            We use cookies only to keep you signed in - never for advertising or third-party tracking:
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>A sign-in cookie, and a short-lived one used while you&apos;re creating your account.</li>
            {process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && (
              <li>A Cloudflare Turnstile cookie, set when you see the &quot;verify you&apos;re human&quot; box on the sign-up page, used only to confirm you&apos;re not a bot.</li>
            )}
          </ul>
        </Section>

        <Section title="4. Who else sees this data">
          <p>
            <strong className="text-foreground">Supabase</strong> hosts our database.{" "}
            <strong className="text-foreground">Whichever of Google (Gemini), Groq or OpenRouter you personally
            connected a key for</strong> receives the text of your own uploaded notes, using your own key, in order
            to write and mark your own practice questions - never anyone else&apos;s notes or answers, and never a
            key you did not provide yourself.{" "}
            {process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && (
              <>
                <strong className="text-foreground">Cloudflare</strong> provides the bot-check box on our sign-up
                page and sees the fact that you loaded it, per its own{" "}
                <a href="https://www.cloudflare.com/turnstileprivacypolicy/" target="_blank" rel="noopener" className="underline hover:text-foreground">
                  Turnstile Privacy Policy
                </a>
                .{" "}
              </>
            )}
            We do not sell personal data, and we do not show ads.
          </p>
        </Section>

        <Section title="5. Why we collect it">
          <p>
            To run the service: creating your account, generating and marking your practice tests, saving your
            answers and scores so you can come back to them, and keeping the service secure.
          </p>
        </Section>

        <Section title="6. How long we keep it">
          <p>
            Account and practice-test records are kept for as long as your account exists, so your history remains
            available to you - we don&apos;t delete them on a schedule, only when the account itself is deleted.
            The one thing kept for a much shorter time is the original uploaded file: once it has been read and
            turned into questions, the file itself is deleted - only the resulting questions and the extracted
            text are kept.
          </p>
        </Section>

        <Section title="7. Your choices">
          <p>
            You can ask abdullahiamodu819@gmail.com to see, correct, or delete the personal data we hold about you
            (including removing a saved AI key at any time from &quot;Connect your AI&quot; yourself), or to close
            your account entirely. If you are a student under the age of majority in your location, a parent,
            guardian or your school may also make this request on your behalf, consistent with your school&apos;s
            own policy.
          </p>
        </Section>

        <Section title="8. Security">
          <p>
            Passwords are hashed (never stored in plain text), your AI key(s) are encrypted before storage and
            decrypted only on the server right before use, and practice questions are served to you without
            exposing the correct answer or model answer until after you submit. No method of transmission or
            storage is perfectly secure, so we can&apos;t guarantee absolute security.
          </p>
        </Section>

        <Section title="9. Changes">
          <p>We may update this policy from time to time; the date at the top will change when we do.</p>
        </Section>

        <Section title="10. Contact">
          <p>Questions about this policy, or a request about your data: abdullahiamodu819@gmail.com.</p>
        </Section>

        <p className="mt-10 text-sm">
          See also our <Link href="/terms" className="font-semibold text-primary hover:underline">Terms of Service</Link>.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
