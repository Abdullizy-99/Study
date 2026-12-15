"use server";
import { revalidatePath } from "next/cache";
import { checkPassword, bumpSessionVersion, currentStudent, hashPassword, startSession } from "@/lib/student-auth";
import { createAdminClient } from "@/lib/supabase/admin";

type Result = { error?: string };

/** Changing the password already logs every OTHER device out on its own (password_hash is
 * part of every cookie's signature - see pack() in lib/student-auth.ts), so the only extra
 * step here is re-issuing this browser's own cookie with the new hash, so the student isn't
 * logged out of the device they're sitting at right now. */
export async function changePassword(currentPassword: string, newPassword: string, again: string): Promise<Result> {
  const student = await currentStudent();
  if (!student) return { error: "Please sign in again." };
  if (!checkPassword(currentPassword, student.password_hash)) return { error: "Your current password is not correct." };
  if (newPassword.length < 8) return { error: "Your new password must have at least 8 characters." };
  if (newPassword !== again) return { error: "The two new passwords are not the same." };
  if (newPassword === currentPassword) return { error: "That's already your password - choose a different one." };

  const hash = hashPassword(newPassword);
  const { error } = await createAdminClient().from("student_accounts").update({ password_hash: hash, failed_logins: 0, locked_until: null }).eq("id", student.id);
  if (error) {
    console.error("changePassword failed", error);
    return { error: "Could not update your password. Try again." };
  }
  startSession(student.id, hash, student.session_version);
  revalidatePath("/practice/settings");
  return {};
}

/** Signs this student out of every device except the one that asked - see bumpSessionVersion
 * in lib/student-auth.ts for how the counter itself invalidates everything, and why this
 * browser needs a freshly re-issued cookie right after to stay logged in. */
export async function signOutOtherDevices(): Promise<Result> {
  const student = await currentStudent();
  if (!student) return { error: "Please sign in again." };
  const next = await bumpSessionVersion(student.id);
  if (next === null) return { error: "Could not sign out other devices. Try again." };
  startSession(student.id, student.password_hash, next);
  revalidatePath("/practice/settings");
  return {};
}
