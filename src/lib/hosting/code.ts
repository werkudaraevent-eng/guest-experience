/*
 * A guest's short address (9 Dec 2026): /k/maju1012-k7q2mx instead of /k/<32 hex>. It reads as who and
 * which day (the first word of the guest or company, then day and month) so GA can tell links apart at a
 * glance, and ends in six random characters: that part is the key, 31 letters and digits taken from
 * crypto, about 887 million combinations. The name and the day are not secret and are not derived into
 * the random part, so knowing the guest never lets anyone work out the link. The long 32-hex token
 * stays valid, so links already sent keep working.
 */

/** No i, l, o, 0 or 1: a code read aloud or from a screenshot is not mistyped. */
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const RANDOM_LENGTH = 6;
const STEM_MAX = 6;
/** Words in front of a name that say nothing about who it is. */
const SKIPPED = new Set(["pt", "cv", "ud", "pd", "yayasan", "bapak", "bpk", "ibu", "bu", "mas", "mbak", "ir", "dr", "drs", "dra", "prof", "mr", "mrs", "ms", "tn", "ny", "sdr", "sdri", "kunjungan"]);

/** The short code of a guest: 2 to 6 letters, day and month, a dash, six random characters. */
export const GUEST_CODE = /^[a-z]{2,6}\d{4}-[a-hj-km-np-z2-9]{6}$/;

/** The first meaningful word of a name as 2 to 6 lower-case letters ("Bapak Andi Contoh" → "andi", "PT Maju Bersama" → "maju"). */
export function nameStem(name: string): string {
  const words = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const word = words.find(item => !SKIPPED.has(item) && item.length >= 2) ?? words.find(item => item.length >= 2) ?? "tamu";
  return word.slice(0, STEM_MAX);
}

/** "2026-12-10" → "1012" (day then month). */
export function dayCode(date: string): string {
  const match = /^\d{4}-(\d{2})-(\d{2})$/.exec(date);
  return match ? `${match[2]}${match[1]}` : "0000";
}

/** `length` characters of the alphabet, every one equally likely (bytes that would favour a character are skipped). */
export function randomCode(length: number = RANDOM_LENGTH): string {
  const limit = 256 - (256 % ALPHABET.length);
  let out = "";
  while (out.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length * 2))) {
      if (byte < limit && out.length < length) out += ALPHABET[byte % ALPHABET.length];
    }
  }
  return out;
}

export function makeGuestCode(name: string, date: string, random: () => string = randomCode): string {
  return `${nameStem(name)}${dayCode(date)}-${random()}`;
}
