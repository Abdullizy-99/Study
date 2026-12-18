-- =====================================================================================
-- StudyAI Practice - database schema (student-only)
-- =====================================================================================
-- Run this once in a fresh Supabase project: SQL Editor -> New query -> paste -> Run.
-- That's the whole setup - one file, five tables, nothing else.
--
-- There is no teacher side and no Supabase Auth user in this app at all: a student is
-- never a Supabase-auth user (see src/lib/student-auth.ts - they sign in with a serial
-- number and password, checked against student_accounts below, through a signed cookie
-- the app issues itself). Because of that, every table here is reached only by server
-- code using the service role key - there are no "authenticated" or "anon" policies
-- below, and that is not a gap, it is the design: Postgres' Row Level Security has
-- nobody to apply it to, since the only road in is already server-side.
--
-- Every table is created with "if not exists", so running this file again later never
-- errors and never touches existing rows.
-- =====================================================================================

-- ---------------------------------------------------------------------------------------
-- 1. Student accounts - real name + password, logged in with a 12-character serial.
-- ---------------------------------------------------------------------------------------
create table if not exists public.student_accounts (
  id                   uuid primary key default gen_random_uuid(),
  full_name            text not null,
  serial               text not null unique,
  password_hash        text not null,
  serial_confirmed_at  timestamptz,
  failed_logins        int not null default 0,
  locked_until         timestamptz,
  last_login_at        timestamptz,
  session_version      int not null default 0,
  created_at           timestamptz not null default now()
);

-- Lets a database that already has student_accounts from an earlier version of this file
-- catch up, the same way the practice_sets and practice_questions blocks further down do.
-- session_version is a plain counter baked into every signed session cookie (see pack() in
-- src/lib/student-auth.ts): bumping it makes every cookie issued before that moment stop
-- matching, which is how "sign out of all other devices" works without needing a server-side
-- session table or forcing a password change. Safe to run again.
alter table public.student_accounts add column if not exists session_version int not null default 0;

-- ---------------------------------------------------------------------------------------
-- 1b. One row per successful login, kept so a student can see "recent sign-ins" on their own
--     account (Settings -> Security) and notice if one of them wasn't them. Best-effort only:
--     ip/user_agent come straight from the request and are never more than that.
-- ---------------------------------------------------------------------------------------
create table if not exists public.login_events (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references public.student_accounts (id) on delete cascade,
  ip          text,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index if not exists login_events_account_idx on public.login_events (account_id, created_at desc);

-- ---------------------------------------------------------------------------------------
-- 2. Each student's own Gemini / Groq / OpenRouter key, encrypted before it ever reaches
--    this table (see src/lib/key-crypto.ts - this column only ever holds ciphertext).
--    Every practice test spends only that one student's own free quota - there is no
--    shared key anywhere in this app.
-- ---------------------------------------------------------------------------------------
create table if not exists public.student_ai_keys (
  account_id          uuid primary key references public.student_accounts (id) on delete cascade,
  gemini_key_enc      text,
  groq_key_enc        text,
  openrouter_key_enc  text,
  updated_at          timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------
-- 3. One row per practice test a student generated for themselves.
--    time_limit_minutes is set once, at generation time, by a fixed rule based on how many
--    questions of each type were asked for (see estimateMinutes() in src/lib/questions.ts) -
--    a plain formula, never something the AI decides. A newly generated test starts out
--    'pending' with started_at left empty: nothing times out while a student is sitting on
--    the "ready to start?" screen, however long that takes. The clock only begins the moment
--    they press Start - startPractice() in src/app/practice/actions.ts moves status to
--    'ready' and sets started_at to that exact instant, which is what the timer counts from.
--
--    session_token is how src/components/practice-runner.tsx notices the same test being
--    opened in a second tab or browser while it is still "ready": whichever tab opened (or
--    re-opened) it most recently holds the current token, and any other tab polling with an
--    older token sees it no longer matches and locks itself until the person chooses to
--    continue there instead. leave_count counts how many times the page was left (another
--    tab, another app, the browser minimized) - reaching MAX_LEAVES (in src/lib/questions.ts)
--    submits the test automatically, the same as the timer running out.
--
--    source_notes is the same (already-trimmed) notes text the questions were written from,
--    kept so "Redo with new questions" (src/app/api/practice/redo/route.ts) can ask the AI for
--    a fresh set from the same material without the student re-uploading anything. Null on any
--    test made before this existed - redo is simply unavailable for those.
-- ---------------------------------------------------------------------------------------
create table if not exists public.practice_sets (
  id                   uuid primary key default gen_random_uuid(),
  account_id           uuid not null references public.student_accounts (id) on delete cascade,
  title                text not null,
  subject              text,
  status               text not null default 'pending' check (status in ('pending', 'ready', 'submitted')),
  time_limit_minutes   int not null default 0 check (time_limit_minutes >= 0),
  session_token        text,
  session_claimed_at   timestamptz,
  leave_count          int not null default 0,
  started_at           timestamptz,
  submitted_at         timestamptz,
  score                numeric,
  max_score            numeric,
  source_notes         text,
  created_at           timestamptz not null default now()
);
create index if not exists practice_sets_account_idx on public.practice_sets (account_id, created_at desc);

-- Lets a database that already has practice_sets from an earlier version of this file catch up.
alter table public.practice_sets add column if not exists session_token text;
alter table public.practice_sets add column if not exists session_claimed_at timestamptz;
alter table public.practice_sets add column if not exists leave_count int not null default 0;
alter table public.practice_sets add column if not exists source_notes text;
alter table public.practice_sets alter column started_at drop not null;
alter table public.practice_sets alter column status set default 'pending';
alter table public.practice_sets drop constraint if exists practice_sets_status_check;
alter table public.practice_sets add constraint practice_sets_status_check check (status in ('pending', 'ready', 'submitted'));

-- ---------------------------------------------------------------------------------------
-- 4. Its questions. correct_answer and marking_guide are the "model answer" for each
--    question - the server only ever sends them to the browser once status = 'submitted'
--    (see src/app/practice/[id]/page.tsx), so a student can never read ahead.
-- ---------------------------------------------------------------------------------------
create table if not exists public.practice_questions (
  id                uuid primary key default gen_random_uuid(),
  practice_set_id   uuid not null references public.practice_sets (id) on delete cascade,
  position          int not null,
  type              text not null check (type in ('mcq', 'truefalse', 'short', 'fill', 'theory')),
  text              text not null,
  options           jsonb,
  correct_answer    text,
  marking_guide     text,
  marks             int not null default 1 check (marks >= 0),
  answer_text       text,
  awarded_marks     numeric,
  ai_feedback       text
);
create index if not exists practice_questions_set_idx on public.practice_questions (practice_set_id, position);

-- Lets a database that already has practice_questions from an earlier version of this file catch
-- up, the same way the practice_sets block above does. "create table if not exists" does nothing
-- once the table already exists, so without these an older table stays missing these columns
-- forever, and a query that asks for one of them fails - which used to surface to a student as
-- the misleading "Practice test not found" instead of the real cause. Safe to run again.
alter table public.practice_questions add column if not exists options jsonb;
alter table public.practice_questions add column if not exists correct_answer text;
alter table public.practice_questions add column if not exists marking_guide text;
alter table public.practice_questions add column if not exists answer_text text;
alter table public.practice_questions add column if not exists awarded_marks numeric;
alter table public.practice_questions add column if not exists ai_feedback text;
alter table public.practice_questions alter column marks set default 1;
alter table public.practice_questions drop constraint if exists practice_questions_type_check;
alter table public.practice_questions add constraint practice_questions_type_check check (type in ('mcq', 'truefalse', 'short', 'fill', 'theory'));
alter table public.practice_questions drop constraint if exists practice_questions_marks_check;
alter table public.practice_questions add constraint practice_questions_marks_check check (marks >= 0);

-- ---------------------------------------------------------------------------------------
-- 5. Counts one "left the page" event as a single atomic step, so two leave events landing
--    at nearly the same instant can't both read the same starting number and overwrite each
--    other (the way a plain "read it in Node, add one, write it back" would risk). Only
--    counts while status is still 'ready' - once a test is submitted, leaving it means nothing.
-- ---------------------------------------------------------------------------------------
create or replace function public.increment_practice_leave(p_id uuid)
returns table(leave_count int)
language sql
security definer
set search_path = public
as $$
  update public.practice_sets set leave_count = leave_count + 1
  where id = p_id and status = 'ready'
  returning practice_sets.leave_count;
$$;

alter table public.student_accounts  enable row level security;
alter table public.student_ai_keys   enable row level security;
alter table public.practice_sets     enable row level security;
alter table public.practice_questions enable row level security;
alter table public.login_events      enable row level security;

grant all on public.student_accounts, public.student_ai_keys, public.practice_sets, public.practice_questions, public.login_events to service_role;
revoke all on function public.increment_practice_leave(uuid) from public, anon, authenticated;
grant execute on function public.increment_practice_leave(uuid) to service_role;
