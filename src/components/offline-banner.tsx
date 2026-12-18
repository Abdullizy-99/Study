"use client";
import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

const RECHECK_WHEN_OK_MS = 20000;
const RECHECK_WHEN_FAILING_MS = 4000;
const FETCH_TIMEOUT_MS = 8000;
// Require two misses in a row before actually showing the banner. A single slow or odd
// response is just as likely to be a one-off blip as a real outage, and a bright red "you're
// offline" banner shown while the connection is actually fine is worse than being a few
// seconds slower to notice a real one.
const MISSES_BEFORE_OFFLINE = 2;

/**
 * A full-width red banner that shows up once the connection genuinely looks gone, and
 * disappears the moment it's back - nothing to dismiss, it just tracks the real state. Sits in
 * the root layout so it shows on every page, including mid-practice-test, which is exactly
 * when losing the connection matters most.
 *
 * navigator.onLine / the browser's own "offline" event is trusted immediately - it reliably
 * reflects real things like airplane mode or a pulled cable. On top of that, a background
 * same-origin request acts as a backstop for the rarer case navigator.onLine can't see (Wi-Fi
 * connected but no real internet): what matters there is only whether a response comes back AT
 * ALL, not what status it carries, since even a server error still proves the network works -
 * and it has to miss twice in a row before the banner shows, specifically to avoid a false
 * alarm from one slow or unlucky request.
 */
export function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let misses = 0;

    // Manual AbortController + setTimeout instead of AbortSignal.timeout(), which isn't
    // available in every browser - where it's missing, calling it throws immediately and
    // every single check would fail closed, showing "offline" permanently regardless of the
    // real connection. This works everywhere fetch itself does.
    async function serverReachable(): Promise<boolean> {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        // Any response at all, any status, proves the request reached the network - a 404 or
        // even a 500 still got there and back, so neither counts as "offline".
        await fetch(location.href, { method: "HEAD", cache: "no-store", signal: controller.signal });
        return true;
      } catch {
        return false;
      } finally {
        clearTimeout(timeout);
      }
    }

    async function recheck() {
      if (cancelled) return;
      if (!navigator.onLine) {
        misses = 0;
        setOffline(true);
        timer = setTimeout(recheck, RECHECK_WHEN_FAILING_MS);
        return;
      }
      const reached = await serverReachable();
      if (cancelled) return;
      if (reached) {
        misses = 0;
        setOffline(false);
        timer = setTimeout(recheck, RECHECK_WHEN_OK_MS);
      } else {
        misses += 1;
        if (misses >= MISSES_BEFORE_OFFLINE) setOffline(true);
        timer = setTimeout(recheck, RECHECK_WHEN_FAILING_MS);
      }
    }

    function handleOffline() {
      misses = 0;
      setOffline(true);
    }
    function handleOnline() {
      misses = 0;
      recheck();
    }

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    recheck();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div role="alert" className="sticky top-0 z-[100] flex items-center justify-center gap-2 bg-red-600 px-4 py-2.5 text-center text-sm font-bold text-white shadow-md">
      <WifiOff className="h-4 w-4 shrink-0" />
      You&apos;re offline - check your connection.
    </div>
  );
}
