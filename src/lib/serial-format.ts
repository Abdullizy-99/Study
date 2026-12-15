/** Live-typing mask for a serial-number input: uppercases, strips anything that isn't a
 * letter or digit, caps it at 12 characters, then inserts a dash every 4 characters so it
 * reads "XXXX-XXXX-XXXX" as the student types or pastes it in. Plain client-safe helper - no
 * crypto, no node-only imports - so it can be shared by every form that collects a serial. */
export function formatSerialInput(value: string) {
  const raw = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  return raw.replace(/(.{4})(?=.)/g, "$1-");
}
