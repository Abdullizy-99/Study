import Link from "next/link";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";

export const metadata = { title: "Terms of Service - StudyAI" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-2 space-y-3 text-sm leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-5xl items-center px-4 sm:px-6">
          <Logo />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated: December 7, 2026</p>

        <div className="mt-6 rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm text-warning">
          This is a plain-language starting point, not finished legal advice. It accurately describes what this
          service actually does, but it hasn&apos;t been reviewed by a lawyer - have someone who can give legal
          advice in Nigeria check it (especially since this app is used by students, some of whom may be minors)
          before relying on it for real.
        </div>

        <Section title="1. Who this is">
          <p>
            StudyAI is operated by Amodu Abdullahi (LASUED), contact abdullahiamodu819@gmail.com. These Terms apply
            to any student who uses it to make and take their own practice tests.
          </p>
        </Section>

        <Section title="2. Accounts">
          <p>
            You create an account with your real name and a password and are given a serial number used to log in
            from then on. You are responsible for keeping your password and serial number private and for
            everything done from your account. Tell abdullahiamodu819@gmail.com if you think your account has been
            used by someone else.
          </p>
        </Section>

        <Section title="3. Your own AI key">
          <p>
            Practice questions are written and marked using an AI key you connect yourself (Gemini, Groq and/or
            OpenRouter). That key, and any use it is put to or cost it incurs, is between you and the provider you
            got it from - review their own terms and free-tier limits before connecting it here. Don&apos;t share
            someone else&apos;s key, or use this service to make automated or excessive calls that could get a key
            suspended or banned.
          </p>
        </Section>

        <Section title="4. Taking a practice test">
          <p>
            A practice test is timed: the length is set automatically from how many questions you asked for, and
            runs against a server-side clock from the moment it is generated. If the clock runs out before you
            finish, whatever you have answered so far is submitted automatically. There is no monitoring beyond
            this - a practice test is self-paced and solo, and nothing stops you from leaving the page or looking
            things up, since you are only testing yourself.
          </p>
        </Section>

        <Section title="5. AI-generated questions and marking">
          <p>
            Question text, correct answers, and the marking of theory/essay answers are all written by an AI model
            from the notes you provide, using your own connected key. AI-written content can contain mistakes -
            treat a practice score and its model answers as a study aid, not an authoritative grade. Amodu Abdullahi
            does not guarantee that AI-generated content is accurate.
          </p>
        </Section>

        <Section title="6. Acceptable use">
          <p>
            Don&apos;t use this service to harass anyone, to impersonate another person, to try to access another
            account, to interfere with the service (for example, by overloading it or probing it for
            vulnerabilities), or for anything unlawful. You are responsible for the material you upload and for
            having the right to use it.
          </p>
        </Section>

        <Section title="7. Availability and &quot;as is&quot; service">
          <p>
            This service is provided as is and as available, without warranties of any kind. It depends on
            third-party services (including Supabase and whichever AI provider your own key is for) that can be
            slow, unavailable or changed without notice, which can affect generating, timing or marking a practice
            test. To the fullest extent the law allows, Amodu Abdullahi is not liable for indirect, incidental or
            consequential damages, or for lost work or lost time, arising from use of the service.
          </p>
        </Section>

        <Section title="8. Ending access">
          <p>
            An account can be locked or removed if these Terms are broken, including attempts to interfere with the
            service. You can ask abdullahiamodu819@gmail.com to close your account at any time.
          </p>
        </Section>

        <Section title="9. Changes">
          <p>We may update these Terms from time to time. Continuing to use the service after a change means you accept the update.</p>
        </Section>

        <Section title="10. Governing law">
          <p>These Terms are governed by the laws of Nigeria, without regard to conflict-of-law rules.</p>
        </Section>

        <Section title="11. Contact">
          <p>Questions about these Terms: abdullahiamodu819@gmail.com.</p>
        </Section>

        <p className="mt-10 text-sm">
          See also our <Link href="/privacy" className="font-semibold text-primary hover:underline">Privacy Policy</Link>.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
