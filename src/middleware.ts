import { NextResponse, type NextRequest } from "next/server";

// These two must match SESSION_COOKIE and IDLE_HOURS in src/lib/student-auth.ts. Duplicated
// as plain values (not imported) on purpose: that file imports Node's "crypto" module, which
// the Edge runtime this middleware runs on can't bundle - importing from it here would break
// the build. This file never reads or checks the cookie's contents, only its name.
const SESSION_COOKIE = "st-session";
const IDLE_HOURS = 4;

/** Every request that carries the session cookie gets it re-set with a fresh expiry, so
 * staying active (loading any page) never logs a student out. Going 4 hours between visits
 * does: the browser will have already stopped sending a cookie whose time ran out, so
 * currentStudent() in student-auth.ts simply sees no cookie at all on the next request - the
 * actual proof that a session is genuine is still its signature, checked there, not here. */
export function middleware(request: NextRequest) {
  const value = request.cookies.get(SESSION_COOKIE)?.value;
  if (!value) return NextResponse.next();

  const response = NextResponse.next();
  response.cookies.set(SESSION_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: IDLE_HOURS * 3600,
  });
  return response;
}

export const config = {
  // Every page and action, skipping static assets and the files Next.js serves itself.
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
