// SERVER ONLY. Encrypts the API keys students paste into "Connect your AI", so that a database leak
// alone can't hand out usable keys. Never import this from a "use client" file.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";

/** Any length in, exactly 32 bytes out (AES-256 needs a 32-byte key). */
function encKey() {
  const secret = process.env.KEY_ENCRYPTION_SECRET;
  if (!secret || secret.startsWith("YOUR-")) {
    throw new Error("KEY_ENCRYPTION_SECRET is missing. Add any long random string to .env.local and restart the dev server.");
  }
  return createHash("sha256").update(secret).digest();
}

/** AES-256-GCM. Returns "iv.authTag.ciphertext", each base64. */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv.toString("base64"), cipher.getAuthTag().toString("base64"), enc.toString("base64")].join(".");
}

/** Throws if the blob is malformed or KEY_ENCRYPTION_SECRET has changed since it was saved. */
export function decryptSecret(blob: string): string {
  const [ivB64, tagB64, dataB64] = blob.split(".");
  if (!ivB64 || !tagB64 || !dataB64) throw new Error("Malformed encrypted value.");
  const decipher = createDecipheriv("aes-256-gcm", encKey(), Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, "base64")), decipher.final()]).toString("utf8");
}
