/** Turns a raw user-agent string into a short, friendly label like "Chrome on Windows" or
 * "Safari on iPhone" for the login-history list - a rough guess from a few common substrings,
 * not a real parser, which is all a "was this you?" list needs. Falls back to "Unknown device"
 * rather than showing the raw string, which is long and not something a student can quickly read.
 * Plain function, no node/Next imports, so client components can use it directly. */
export function summarizeUserAgent(ua: string | null): string {
  if (!ua) return "Unknown device";
  const os = ua.includes("iPhone")
    ? "iPhone"
    : ua.includes("iPad")
      ? "iPad"
      : ua.includes("Android")
        ? "Android"
        : ua.includes("Mac OS X")
          ? "Mac"
          : ua.includes("Windows")
            ? "Windows"
            : ua.includes("Linux")
              ? "Linux"
              : null;
  const browser = ua.includes("Edg/")
    ? "Edge"
    : ua.includes("OPR/") || ua.includes("Opera")
      ? "Opera"
      : ua.includes("Chrome/") && !ua.includes("Chromium")
        ? "Chrome"
        : ua.includes("CriOS")
          ? "Chrome"
          : ua.includes("Firefox/") || ua.includes("FxiOS")
            ? "Firefox"
            : ua.includes("Safari/") && !ua.includes("Chrome/")
              ? "Safari"
              : null;
  if (browser && os) return `${browser} on ${os}`;
  return browser || os || "Unknown device";
}
