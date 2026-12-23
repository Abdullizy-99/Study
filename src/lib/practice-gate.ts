// SERVER ONLY. Shared checks for every page under /practice.
import { redirect } from "next/navigation";
import { currentStudent } from "@/lib/student-auth";
import { countKeys, getKeyStatus, type KeyStatus } from "@/lib/student-ai-keys";

export const MIN_KEYS = 2;

/** Every /practice page needs a logged-in student first. */
export async function requireStudent() {
  const student = await currentStudent();
  if (!student) redirect("/login");
  return student;
}

/** Everything under /practice except /practice/keys itself also needs at least 2 of the 3 AI keys saved. */
export async function requireKeys(accountId: string): Promise<KeyStatus> {
  const status = await getKeyStatus(accountId);
  if (countKeys(status) < MIN_KEYS) redirect("/practice/keys");
  return status;
}
