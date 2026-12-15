import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

// Open http://localhost:3000/api/health while developing to see what is wrong.
// Shows only yes/no and timings. It never shows any key.
export async function GET() {
  if (process.env.NODE_ENV === "production") return new NextResponse("Not found", { status: 404 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

  const out: Record<string, unknown> = {
    supabaseProject: url ? new URL(url).hostname : "MISSING",
    publishableKeySet: Boolean(anon),
    secretKeySet: Boolean(service),
    keyEncryptionSecretSet: Boolean(process.env.KEY_ENCRYPTION_SECRET && !process.env.KEY_ENCRYPTION_SECRET.startsWith("YOUR-")),
    nodeVersion: process.version,
  };

  // 1. Can this computer reach Supabase at all? Measured twice: the second is the normal speed.
  async function ping() {
    const started = Date.now();
    try {
      const res = await fetch(`${url}/auth/v1/health`, { headers: { apikey: anon }, signal: AbortSignal.timeout(15000), cache: "no-store" });
      return { ok: res.ok, status: res.status, ms: Date.now() - started };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.name : "failed", ms: Date.now() - started };
    }
  }
  out.supabaseReachable = await ping();
  out.supabaseReachableAgain = await ping();

  // 2. Is there data in this project? (needs the secret key)
  if (url && service) {
    try {
      const admin = createClient(url, service, { auth: { persistSession: false } });
      const t = Date.now();
      const students = await admin.from("student_accounts").select("id", { count: "exact", head: true });
      const practiceSets = await admin.from("practice_sets").select("id", { count: "exact", head: true });
      out.database = {
        ms: Date.now() - t,
        studentAccounts: students.error ? `error: ${students.error.message}` : students.count,
        practiceSets: practiceSets.error ? `error: ${practiceSets.error.message}` : practiceSets.count,
      };
    } catch (e) {
      out.database = { error: e instanceof Error ? e.name : "failed" };
    }
  }

  return NextResponse.json(out, { status: 200 });
}
