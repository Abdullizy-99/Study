// SERVER ONLY. Best-effort info about the current request - never more reliable than whatever
// the client/proxy chose to send, so nothing here is treated as a security guarantee.
// Imports next/headers, so this file must never be imported from a "use client" component -
// the plain-function half of this (summarizeUserAgent) lives in lib/user-agent.ts instead,
// specifically so client components can use it without pulling next/headers into the bundle.
import { headers } from "next/headers";

/** Best-effort visitor IP from standard proxy headers (Vercel sets x-forwarded-for). */
export function requestIp(): string | null {
  try {
    return headers().get("x-forwarded-for")?.split(",")[0]?.trim() || headers().get("x-real-ip") || null;
  } catch {
    return null;
  }
}

export function requestUserAgent(): string | null {
  try {
    return headers().get("user-agent") || null;
  } catch {
    return null;
  }
}
