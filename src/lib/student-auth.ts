// SERVER ONLY. Student accounts: real name + password, then a 12-character serial used to log in.
import { createHmac, randomInt, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { checkPassword, hashPassword } from "@/lib/password";
import { createAdminClient } from "@/lib/supabase/admin";

export { checkPassword, hashPassword };

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ"; // no I, L, O
const DIGITS = "23456789"; // no 0, 1
export const MAX_LOGIN_TRIES = 5;
export const LOCK_MINUTES = 15;
// IDLE_HOURS is the real, practical timeout: the session cookie's browser-side expiry, kept
// alive on every request by middleware.ts (see there - it must use the same two constants
// below). Staying active never logs anyone out; going quiet for 4 hours does, because the
// browser simply stops sending a cookie it has already let expire. SESSION_MAX_DAYS is a
// separate, generous outer ceiling baked into the cookie's own signature (see pack() below),
// in case something were ever keeping a cookie alive without genuine visits.
export const IDLE_HOURS = 4;
const SESSION_MAX_DAYS = 30;
export const SESSION_COOKIE = "st-session";
const PENDING_COOKIE = "st-pending";

/** 12 characters, always a mixture of letters and numbers. */
export function makeSerial() {
  const chars: string[] = [];
  for (let i = 0; i < 12; i++) chars.push(i % 2 === 0 ? LETTERS[randomInt(LETTERS.length)] : DIGITS[randomInt(DIGITS.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export const formatSerial = (s: string) => s.replace(/(.{4})(?=.)/g, "$1-");
export const cleanSerial = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, "");

const secret = () => process.env.SUPABASE_SERVICE_ROLE_KEY || "dev-only-secret";
const sign = (text: string) => createHmac("sha256", secret()).update(text).digest("hex");

function pack(kind: string, id: string, passwordHash: string, sessionVersion: number, ttlMs: number) {
  const exp = Date.now() + ttlMs;
  // The password hash AND session_version are both part of the signature, so either changing
  // the password or bumping session_version (see bumpSessionVersion below) logs every cookie
  // issued before that moment out, on every device - accountFrom re-checks against whatever
  // the two are right now in the database, not whatever they were when this cookie was issued.
  return `${id}.${exp}.${sign(`${kind}.${id}.${passwordHash}.${sessionVersion}.${exp}`)}`;
}

function unpack(kind: string, raw: string | undefined) {
  if (!raw) return null;
  const [id, expStr, sig] = raw.split(".");
  const exp = Number(expStr);
  if (!id || !sig || !Number.isFinite(exp) || exp < Date.now()) return null;
  return { id, exp, sig, kind };
}

const cookieBase = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };

export function startSession(id: string, passwordHash: string, sessionVersion: number) {
  cookies().set(SESSION_COOKIE, pack("session", id, passwordHash, sessionVersion, SESSION_MAX_DAYS * 86_400_000), { ...cookieBase, maxAge: IDLE_HOURS * 3600 });
}
export function endSession() {
  cookies().delete(SESSION_COOKIE);
}
/** Short-lived cookie that lets the new student see their serial (until they confirm they memorized it).
 * A brand new account always starts at session_version 0, so there's nothing to look up here. */
export function startPending(id: string, passwordHash: string) {
  cookies().set(PENDING_COOKIE, pack("pending", id, passwordHash, 0, 60 * 60_000), { ...cookieBase, maxAge: 3600 });
}
export function endPending() {
  cookies().delete(PENDING_COOKIE);
}

type Account = { id: string; full_name: string; serial: string; password_hash: string; serial_confirmed_at: string | null; session_version: number };

async function accountFrom(kind: "session" | "pending", cookieName: string): Promise<Account | null> {
  const parts = unpack(kind, cookies().get(cookieName)?.value);
  if (!parts) return null;
  const { data } = await createAdminClient()
    .from("student_accounts")
    .select("id, full_name, serial, password_hash, serial_confirmed_at, session_version")
    .eq("id", parts.id)
    .maybeSingle();
  if (!data) return null;
  const good = sign(`${kind}.${parts.id}.${data.password_hash}.${data.session_version}.${parts.exp}`);
  if (good.length !== parts.sig.length || !timingSafeEqual(Buffer.from(good), Buffer.from(parts.sig))) return null;
  return data as Account;
}

/** The logged-in student, or null. Only confirmed accounts can be logged in. */
export async function currentStudent() {
  const a = await accountFrom("session", SESSION_COOKIE);
  return a && a.serial_confirmed_at ? a : null;
}
export const pendingStudent = () => accountFrom("pending", PENDING_COOKIE);

export const BAD_LOGIN = "That serial number or password is not correct.";

/** Checks serial + password, counts wrong tries and locks the account after too many. */
export async function verifyCredentials(
  serialRaw: string,
  password: string
): Promise<{ account?: { id: string; full_name: string; password_hash: string; session_version: number }; error?: string }> {
  const serial = cleanSerial(serialRaw);
  if (serial.length !== 12 || !password) return { error: BAD_LOGIN };
  const admin = createAdminClient();
  const { data: a } = await admin
    .from("student_accounts")
    .select("id, full_name, password_hash, failed_logins, locked_until, serial_confirmed_at, session_version")
    .eq("serial", serial)
    .maybeSingle();
  if (!a || !a.serial_confirmed_at) return { error: BAD_LOGIN };

  const lockedMsg = `Too many wrong tries. Wait ${LOCK_MINUTES} minutes and try again.`;
  if (a.locked_until && new Date(a.locked_until as string).getTime() > Date.now()) return { error: lockedMsg };
  if (!checkPassword(password, a.password_hash as string)) {
    const failures = ((a.failed_logins as number) ?? 0) + 1;
    const lock = failures >= MAX_LOGIN_TRIES;
    await admin
      .from("student_accounts")
      .update({ failed_logins: lock ? 0 : failures, locked_until: lock ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null })
      .eq("id", a.id);
    return { error: lock ? lockedMsg : BAD_LOGIN };
  }
  await admin.from("student_accounts").update({ failed_logins: 0, locked_until: null, last_login_at: new Date().toISOString() }).eq("id", a.id);
  return { account: { id: a.id as string, full_name: a.full_name as string, password_hash: a.password_hash as string, session_version: a.session_version as number } };
}

export const BAD_RESET = "That serial number and full name don't match a confirmed account.";

/** There's no email on file to send a reset link to, so resetting a forgotten password proves
 * identity with the serial number (effectively a long recovery key - the alphabet it's drawn
 * from deliberately excludes the few letters/digits that look alike, see makeSerial above)
 * plus the full name given at registration, instead of the password itself. Wrong attempts
 * count against the same failed_logins/locked_until columns a wrong password would, and lock
 * the account the same way, so this can't be used to mass-guess whose serial is whose. */
export async function verifyIdentityForReset(serialRaw: string, fullNameRaw: string): Promise<{ account?: { id: string }; error?: string }> {
  const serial = cleanSerial(serialRaw);
  const name = fullNameRaw.replace(/\s+/g, " ").trim().toLowerCase();
  if (serial.length !== 12 || !name) return { error: BAD_RESET };
  const admin = createAdminClient();
  const { data: a } = await admin
    .from("student_accounts")
    .select("id, full_name, failed_logins, locked_until, serial_confirmed_at")
    .eq("serial", serial)
    .maybeSingle();
  if (!a || !a.serial_confirmed_at) return { error: BAD_RESET };

  const lockedMsg = `Too many wrong tries. Wait ${LOCK_MINUTES} minutes and try again.`;
  if (a.locked_until && new Date(a.locked_until as string).getTime() > Date.now()) return { error: lockedMsg };
  if ((a.full_name as string).trim().toLowerCase() !== name) {
    const failures = ((a.failed_logins as number) ?? 0) + 1;
    const lock = failures >= MAX_LOGIN_TRIES;
    await admin
      .from("student_accounts")
      .update({ failed_logins: lock ? 0 : failures, locked_until: lock ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null })
      .eq("id", a.id);
    return { error: lock ? lockedMsg : BAD_RESET };
  }
  return { account: { id: a.id as string } };
}

export type LoginEvent = { id: string; ip: string | null; user_agent: string | null; created_at: string };

/** Fire-and-forget: a failure here should never block the login itself, so this never throws. */
export async function recordLoginEvent(accountId: string, ip: string | null, userAgent: string | null) {
  try {
    await createAdminClient().from("login_events").insert({ account_id: accountId, ip, user_agent: userAgent });
  } catch (e) {
    console.error("recordLoginEvent failed", e);
  }
}

/** Most recent sign-ins for the Security section of Settings, newest first. */
export async function recentLoginEvents(accountId: string, limit = 8): Promise<LoginEvent[]> {
  const { data } = await createAdminClient()
    .from("login_events")
    .select("id, ip, user_agent, created_at")
    .eq("account_id", accountId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as LoginEvent[];
}

/** "Sign out of all other devices": bumps session_version so every cookie issued before this
 * moment - on any device - stops matching on its next check (see accountFrom above). Returns
 * the new value so the caller can immediately re-issue a fresh cookie for THIS browser with
 * it, which is what keeps the device that asked for this still logged in while every other one
 * is signed out. */
export async function bumpSessionVersion(accountId: string): Promise<number | null> {
  const admin = createAdminClient();
  const { data: a } = await admin.from("student_accounts").select("session_version").eq("id", accountId).maybeSingle();
  if (!a) return null;
  const next = ((a.session_version as number) ?? 0) + 1;
  const { error } = await admin.from("student_accounts").update({ session_version: next }).eq("id", accountId);
  if (error) {
    console.error("bumpSessionVersion failed", error);
    return null;
  }
  return next;
}

