// SERVER ONLY. Each student's own Gemini/Groq/OpenRouter keys ("Connect your AI"), encrypted at
// rest. Used only for that student's own practice tests - there is no shared key anywhere in this
// app. Never import this from a "use client" file.
import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret, encryptSecret } from "@/lib/key-crypto";
import type { AIKeys } from "@/lib/gemini";

export type KeyStatus = { gemini: boolean; groq: boolean; openrouter: boolean };

type Row = { gemini_key_enc: string | null; groq_key_enc: string | null; openrouter_key_enc: string | null };

async function row(accountId: string): Promise<Row | null> {
  const { data } = await createAdminClient()
    .from("student_ai_keys")
    .select("gemini_key_enc, groq_key_enc, openrouter_key_enc")
    .eq("account_id", accountId)
    .maybeSingle();
  return (data as Row | null) ?? null;
}

/** Which keys are saved, without ever decrypting them - safe to use for UI state and the "2 of 3" gate. */
export async function getKeyStatus(accountId: string): Promise<KeyStatus> {
  const r = await row(accountId);
  return { gemini: Boolean(r?.gemini_key_enc), groq: Boolean(r?.groq_key_enc), openrouter: Boolean(r?.openrouter_key_enc) };
}

export const countKeys = (s: KeyStatus) => Number(s.gemini) + Number(s.groq) + Number(s.openrouter);

/** Decrypted, server-only - used right before an AI call and never sent to the browser. */
export async function getStudentKeys(accountId: string): Promise<AIKeys> {
  const r = await row(accountId);
  if (!r) return {};
  const out: AIKeys = {};
  try {
    if (r.gemini_key_enc) out.gemini = decryptSecret(r.gemini_key_enc);
    if (r.groq_key_enc) out.groq = decryptSecret(r.groq_key_enc);
    if (r.openrouter_key_enc) out.openrouter = decryptSecret(r.openrouter_key_enc);
  } catch {
    // KEY_ENCRYPTION_SECRET changed since these were saved: treat it as if nothing had been saved.
    return {};
  }
  return out;
}

/** Saves whichever keys are given (trimmed, non-empty). Leaves any other saved key untouched, so
 * replacing one key doesn't wipe the others. */
export async function saveStudentKeys(accountId: string, input: { gemini?: string; groq?: string; openrouter?: string }): Promise<{ error?: string }> {
  const update: Record<string, unknown> = { account_id: accountId, updated_at: new Date().toISOString() };
  try {
    if (input.gemini?.trim()) update.gemini_key_enc = encryptSecret(input.gemini.trim());
    if (input.groq?.trim()) update.groq_key_enc = encryptSecret(input.groq.trim());
    if (input.openrouter?.trim()) update.openrouter_key_enc = encryptSecret(input.openrouter.trim());
  } catch (e) {
    // encryptSecret throws if KEY_ENCRYPTION_SECRET isn't set - without this try/catch that
    // was an unhandled exception, which Next.js turns into a generic crash page instead of a
    // message that actually says what's wrong.
    console.error("saveStudentKeys: encryption failed", e);
    return { error: e instanceof Error ? e.message : "Could not encrypt your keys. Check KEY_ENCRYPTION_SECRET is set." };
  }
  if (Object.keys(update).length <= 2) return {}; // nothing non-empty was given
  const { error } = await createAdminClient().from("student_ai_keys").upsert(update, { onConflict: "account_id" });
  if (error) {
    console.error("saveStudentKeys failed", error);
    return { error: `Could not save your keys (database said: ${error.message}). Make sure supabase/schema.sql has been run in your Supabase project.` };
  }
  return {};
}

/** Removes one saved key (set it back to "not saved"). */
export async function forgetStudentKey(accountId: string, which: "gemini" | "groq" | "openrouter"): Promise<{ error?: string }> {
  const column = `${which}_key_enc`;
  const { error } = await createAdminClient()
    .from("student_ai_keys")
    .upsert({ account_id: accountId, [column]: null, updated_at: new Date().toISOString() }, { onConflict: "account_id" });
  return { error: error ? "Could not remove that key." : undefined };
}

/** Removes every saved key for this student. */
export async function forgetAllStudentKeys(accountId: string): Promise<{ error?: string }> {
  const { error } = await createAdminClient().from("student_ai_keys").delete().eq("account_id", accountId);
  return { error: error ? "Could not remove your keys." : undefined };
}
