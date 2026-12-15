"use server";
import { revalidatePath } from "next/cache";
import { currentStudent } from "@/lib/student-auth";
import { forgetAllStudentKeys, forgetStudentKey, saveStudentKeys } from "@/lib/student-ai-keys";

type Result = { error?: string };

async function student() {
  const s = await currentStudent();
  if (!s) return null;
  return s;
}

/** Saves whichever of the 3 boxes were filled in. Boxes left blank (or already saved) are untouched. */
export async function saveKeys(fields: { gemini?: string; groq?: string; openrouter?: string }): Promise<Result> {
  const s = await student();
  if (!s) return { error: "Please sign in again." };
  const clean = {
    gemini: fields.gemini?.trim().slice(0, 400),
    groq: fields.groq?.trim().slice(0, 400),
    openrouter: fields.openrouter?.trim().slice(0, 400),
  };
  const res = await saveStudentKeys(s.id, clean);
  revalidatePath("/practice/keys");
  return res;
}

export async function forgetKey(which: "gemini" | "groq" | "openrouter"): Promise<Result> {
  const s = await student();
  if (!s) return { error: "Please sign in again." };
  const res = await forgetStudentKey(s.id, which);
  revalidatePath("/practice/keys");
  return res;
}

export async function forgetAllKeys(): Promise<Result> {
  const s = await student();
  if (!s) return { error: "Please sign in again." };
  const res = await forgetAllStudentKeys(s.id);
  revalidatePath("/practice/keys");
  return res;
}
