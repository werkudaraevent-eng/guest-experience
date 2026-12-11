/*
 * The wish cloud (11 Dec 2026): every word of the wishes on the screen, the more people wrote it the larger. Pure, so tested.
 */

/** Small words that say nothing on their own (Indonesian and English), left out of the cloud. */
const STOP = new Set([
  "dan", "yang", "di", "ke", "dari", "untuk", "dengan", "atau", "ini", "itu", "pada", "dalam", "akan", "agar", "bisa", "jadi", "juga",
  "kita", "kami", "aku", "saya", "kamu", "kalian", "mereka", "semua", "selalu", "lebih", "makin", "semakin", "tetap", "terus", "lagi",
  "ada", "adalah", "para", "tahun", "depan", "lain", "satu", "saling", "the", "and", "for", "to", "of", "a", "an", "in", "we", "you", "all", "be", "is", "our", "my",
  "semoga", "moga", "nya", "pun", "lah", "ya", "yg", "dgn", "utk", "tuk", "buat", "sama", "dong", "deh", "sih",
]);

export type CloudWord = { word: string; count: number };

/** One word as the cloud shows it: lower case, letters and digits only (an apostrophe or dash inside stays). */
export function cloudWord(raw: string): string {
  return raw.toLowerCase().normalize("NFC").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

/** The words of these wishes, the most written first (ties: alphabetical), at most `most`. */
export function countWords(messages: readonly string[], most = 120): CloudWord[] {
  const counts = new Map<string, number>();
  for (const message of messages) {
    for (const raw of message.split(/[\s,.;:!?/()"“”]+/)) {
      const word = cloudWord(raw);
      if (word.length < 2 || STOP.has(word) || /^\d+$/.test(word)) continue;
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  return [...counts].map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, "id")).slice(0, most);
}
