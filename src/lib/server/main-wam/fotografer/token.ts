import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { TOKEN_PATTERN, TOKEN_PREFIX } from "@/lib/main-wam/fotografer/limits";
import { praWamSecret } from "@/lib/pra-wam/session-token";

/*
 * A photographer's upload link: a long secret ("fg_" and 43 characters of base64url = 256 bits). Only its SHA-256 is kept
 * (mw_photographers.token_hash), so a database leak gives nobody a working link. It is made from the server's own secret, the
 * photographer's id and the moment it was made, so Admin can copy it again at any time without the link being stored anywhere
 * (owner, 2 Jan 2027: "kenapa tidak kasi tombol copy tautan saja"). Another moment is another link, so a replaced one is dead.
 * It cannot be guessed (256 bits), so a lookup by hash is safe; the stored hash is still compared in constant time.
 */

/** The link of a photographer made at `madeAt` (any spelling of the instant, to the millisecond); null without the server's secret. */
export function linkFor(id: string, madeAt: string, secret = praWamSecret()): string | null {
  const at = Date.parse(madeAt);
  if (!secret || Number.isNaN(at)) return null;
  return `${TOKEN_PREFIX}${createHmac("sha256", secret).update(`mw-fotografer-link\0${id.toLowerCase()}\0${at}`).digest("base64url")}`;
}
/** A random link nobody can copy again: the team's entry, which is not opened by a link. */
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
