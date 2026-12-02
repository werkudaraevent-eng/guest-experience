import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { TOKEN_PATTERN, TOKEN_PREFIX } from "@/lib/main-wam/fotografer/limits";

/*
 * A photographer's upload link: a long random secret ("fg_" and 43 characters of base64url = 256 bits) that is in the address
 * and nowhere else. Only its SHA-256 is kept (mw_photographers.token_hash), so a database leak gives nobody a working link.
 * It cannot be guessed (256 bits), so a lookup by hash is safe; the stored hash is still compared in constant time.
 */

export const newLink = () => `${TOKEN_PREFIX}${randomBytes(32).toString("base64url")}`;
export const hashLink = (link: string) => createHash("sha256").update(link, "utf8").digest("hex");
/** The last four characters, kept so the admin can tell links apart ("…k3Zq"); never enough to use the link. */
export const linkHint = (link: string) => link.slice(-4);
export const looksLikeLink = (value: unknown): value is string => typeof value === "string" && TOKEN_PATTERN.test(value);

/** Two hex hashes equal, in constant time. */
export function sameHash(a: string, b: string): boolean {
  if (!/^[0-9a-f]{64}$/.test(a) || !/^[0-9a-f]{64}$/.test(b)) return false;
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}
