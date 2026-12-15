# StudyAI Practice

A student-only self-study app: upload your own notes, generate practice questions with your own
free Gemini/Groq/OpenRouter key, answer with no answers shown, then see what you got right.
Next.js 14 (App Router) + TypeScript + Tailwind CSS + shadcn/ui + Supabase.

There is no teacher side here - every student brings their own AI key, so one school's worth of
students can use the app without sharing a single quota between them.

## Set up Supabase (once)

1. Create a project at https://supabase.com (free plan is fine).
2. Copy `.env.example` to `.env.local` and fill in the Project URL and anon key
   (Project Settings -> API), plus `SUPABASE_SERVICE_ROLE_KEY` from the same page.
3. In the Supabase SQL Editor, paste and run `supabase/schema.sql`. That's the whole database
   setup - one file, four tables (`student_accounts`, `student_ai_keys`, `practice_sets`,
   `practice_questions`), nothing else. Safe to run again later; it won't touch existing rows.
4. Generate a `KEY_ENCRYPTION_SECRET` and add it to `.env.local` (see `.env.example` for the
   one-line command). This encrypts each student's own AI keys before they're stored.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Screens

| Route | Screen |
|---|---|
| `/` | Student log in (serial number + password) |
| `/register` | Student creates an account and gets a 12-character serial number |
| `/dashboard` | Redirects straight to `/practice` |
| `/practice/keys` | Connect your own Gemini/Groq/OpenRouter key(s) - at least 2 of the 3 |
| `/practice` | List of practice tests the student has made for themselves |
| `/practice/new` | Upload or paste material, pick question types and how many of each |
| `/practice/ID` | A generated test's one URL, in three states: a "Ready?" screen with a Start button (clock hasn't started), the timed runner once started (no answers shown), then the score and a "Check result" reveal after submitting |

## Project layout

- `src/app` pages and layouts
- `src/components/ui` shadcn/ui components (button, card, input, progress, ...)
- `src/components` StudyAI components (forms, the practice runner, the answer area, ...)
- `src/lib` server-only logic: AI calls (`gemini.ts`, `backup-ai.ts`), student session
  (`student-auth.ts`), key encryption (`key-crypto.ts`), marking (`marking.ts`), and the fixed
  timer rule (`questions.ts`)

To add more shadcn components later: `npx shadcn@latest add dialog` (config is in `components.json`).

## How a student works

A student makes one account (real name + password) and gets a 12-character serial number, which
is what they actually log in with. Accounts are never Supabase-auth users - the whole student side
reads and writes the database through server code using `SUPABASE_SERVICE_ROLE_KEY`, authorizing
each request against a signed cookie session (`src/lib/student-auth.ts`), so a student never gets
direct database access and there is nothing for Postgres Row Level Security to apply to.

**A session stays alive only while it's actually used.** Logging in doesn't grant a fixed window
you can come back to later - `src/middleware.ts` refreshes the session cookie's expiry on every
single request, so visiting any page resets the clock. Go 4 hours (`IDLE_HOURS` in
`student-auth.ts`) without visiting at all, and the browser will have already let that cookie
expire - the next visit just shows the login page again, nothing to clean up server-side.

Before making a test, a student connects their own AI: three boxes (Gemini, Groq, OpenRouter) under
`/practice/keys`, each with a "Where do I get this?" dropdown linking to the right page. At least
**2 of the 3** are required (not all three - Gemini is only needed for reading scanned PDFs/photos;
typed documents work with just Groq and/or OpenRouter).

From there: upload or paste notes (`/practice/new`), the student's own keys write the questions,
and a fixed-rule timer is calculated for it (see below) - but the clock does **not** start yet.
A freshly generated test sits as `status = 'pending'` on a "Ready?" screen with a Start button;
the questions are already written and saved, so coming back to it later never needs the AI to
regenerate anything. The clock only begins the instant Start is pressed (`startPractice()` in
`src/app/practice/actions.ts`, which is the only thing that sets `started_at`). From there it's
the timed runner, no answers shown, and once they finish - or the clock runs out, whichever comes
first - it's marked immediately.

A student logs out from the **Log out** button in the header on every Practice page except the
live runner itself (`src/components/practice-header.tsx`) - there's no logout control shown while
a timed test is actually running, on purpose. mcq/true-false/fill/short are marked by comparing text; theory/
essay answers are graded by AI using the question's marking guide, since there's no teacher to
review them. The result page shows the score straight away, with a **Check result** control the
student opens when ready, laying out every question next to what they answered: objective types
show the correct answer, theory/essay shows a **Model answer** (the marking guide, in plain terms)
plus the AI's written feedback on that specific answer.

**The timer is a fixed rule, not an AI decision.** `estimateMinutes()` in `src/lib/questions.ts`
adds up a fixed number of minutes per question by type (quick types like multiple-choice get about
a minute, theory/essay gets about four) and that total becomes `practice_sets.time_limit_minutes`
at generation time - the AI is never asked how long the test should take. Tune the per-type minutes
in that one function if you want a different rule.

Every `/practice` route is gated on the student being logged in and having at least 2 keys saved
(`src/lib/practice-gate.ts`), checked again server-side in `/api/practice/generate` so the check
can't be skipped by calling the API directly.

**While a test is in progress**, two things are watched, and one deliberately isn't:
- **Opened in a second tab or browser:** each `practice_sets` row carries a `session_token`.
  Opening the test claims it (overwrites the token); every few seconds the open tab checks
  whether its token still matches. Whichever tab or browser opened (or re-opened) it most
  recently stays active - any other one sees its token no longer matches and freezes with a
  "this test is open somewhere else" screen and a "Continue here" button to take it back.
- **Leaving the page:** switching tabs/apps or minimizing the browser increments
  `leave_count` (`increment_practice_leave` in `schema.sql`). Reaching 10 submits the test
  automatically, the same as the timer running out.
- **Copy and paste are never blocked.** There is no clipboard restriction anywhere in
  `practice-runner.tsx` or `answer-area.tsx` - a student can paste into any answer freely.

## Bring-your-own AI key

Each student's Gemini/Groq/OpenRouter key is encrypted (`src/lib/key-crypto.ts`) before it's saved
in `student_ai_keys`, and is only ever decrypted server-side, right before an AI call. There is no
shared key anywhere in this app - every practice test spends only that one student's own free
quota. A saved key shows as "Saved" with a Replace/Remove option, never echoed back in full.

How the fallback works: for a given student, questions are written by whichever of their saved AIs
is tried first (Groq first if they saved a Groq key, Gemini first otherwise - see `AI_ORDER` in
`.env.example` to change this for everyone). If that one is slow (over 45 seconds), busy, or out of
its free limit, the app tries that student's next saved key, automatically. Reading scanned PDFs and
photos still uses that student's Gemini key only, since Groq/OpenRouter can't read images.
