"use client";
import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

/**
 * A full-width red banner that shows up the moment the browser reports no network connection,
 * and disappears the moment it's back - nothing to dismiss, it just tracks the real state.
 * Sits in the root layout so it shows on every page, including mid-practice-test, which is
 * exactly when losing the connection matters most.
 *
 * navigator.onLine only reflects the OS/browser's own idea of "connected to a network", not
 * "the internet actually works" (Wi-Fi with no internet still reports online), so this also
 * does a real same-origin fetch whenever the browser claims to be online, and only then clears
 * the banner - that fetch is what actually proves the connection works, not just the event.
 */
export function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    // A HEAD request for the page itself: same-origin, no server logic, nothing to parse -
    // just "did a response come back at all". Used both right after the browser says it's back
    // online, and on a slow retry loop while we still think we're offline (in case the
    // "online" event itself never fires, which happens).
    async function reallyOnline() {
      try {
        const res = await fetch(location.pathname, { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(5000) });
        return res.ok || (res.status >= 200 && res.status < 500);
      } catch {
        return false;
      }
    }

    async function recheck() {
      if (cancelled) return;
      const ok = navigator.onLine && (await reallyOnline());
      if (cancelled) return;
      setOffline(!ok);
      timer = setTimeout(recheck, ok ? 15000 : 4000);
    }

    function handleOffline() {
      setOffline(true);
    }
    function handleOnline() {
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
