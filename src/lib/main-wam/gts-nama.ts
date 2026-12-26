/*
 * Guess the Person, the second Guess the Spot session (pemilik, 26 Des 2026): the photo is a colleague and the
 * player types the name, without choices. What can be decided from the names alone is decided here (the full
 * name, the nama panggilan, or a part of it: right at once, also on a weak signal); the rest is for the AI
 * (server/ai/tugas/nilai-nama.ts), and `closeName` is the answer when no AI is reachable. Pure.
 */

/** 100: this person; 50: nearly (the bonus is halved); 0: someone else, or no name. */
export type NameScore = 0 | 50 | 100;
export type PersonName = { fullName: string; nickname?: string | null };

export const GUESS_NAME_MAX = 60;

const HONORIFICS = new Set(["pak", "bu", "bapak", "ibu", "mas", "mbak", "mba", "kak", "kakak", "bang", "abang", "kang", "mr", "mrs", "ms"]);
/** Names so many people carry that they point at nobody by themselves. */
const COMMON = new Set(["muhammad", "mohammad", "muhamad", "mohamad", "moh", "muh", "mochamad", "mochammad", "ahmad", "achmad", "abdul", "nur", "siti", "sri"]);

/** Small letters, no accents or punctuation, no Pak, Bu, Mas in front. */
export function plainName(value: string): string {
  const words = value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/['’`]/g, "").replace(/[^a-z]+/g, " ").trim().split(" ").filter(Boolean);
  while (words.length > 1 && HONORIFICS.has(words[0])) words.shift();
  return words.join(" ");
}

const joined = (value: string) => value.replaceAll(" ", "");
/** The same sound written the old or the long way: Soesanto and Susanto, Anissa and Anisa. */
const sound = (value: string) => joined(value).replaceAll("oe", "u").replaceAll("dj", "j").replaceAll("tj", "c").replaceAll("y", "i").replaceAll("v", "f").replaceAll("ph", "f").replace(/(.)\1+/g, "$1");

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

const namesOf = (person: PersonName) => [person.fullName, person.nickname ?? ""].map(plainName).filter(Boolean);
const isName = (guess: string, person: PersonName) => namesOf(person).some(name => joined(name) === joined(guess));

/** The score the names alone decide, or null when it takes judgement. `others` are the colleagues who are not in the photo. */
export function sureName(typed: string, person: PersonName, others: readonly PersonName[] = []): NameScore | null {
  const guess = plainName(typed);
  if (!guess) return 0;
  if (isName(guess, person)) return 100;
  const own = new Set(namesOf(person).flatMap(name => name.split(" ")));
  const words = guess.split(" ");
  const part = words.every(word => word.length > 1 && own.has(word));
  // Exactly what another colleague is called: that colleague is meant, unless this person carries the name too.
  if (others.some(other => isName(guess, other))) return part ? 50 : 0;
  return part && words.some(word => word.length > 2 && !COMMON.has(word)) ? 100 : null;
}

/** The score by spelling alone, for when the AI does not answer. */
export function closeName(typed: string, person: PersonName): NameScore {
  const guess = plainName(typed);
  const names = namesOf(person);
  const whole = [...names, ...names.flatMap(name => name.split(" ")).filter(word => word.length > 2 && !COMMON.has(word))];
  if (joined(guess).length < 3) return 0;
  if (whole.some(name => sound(name) === sound(guess))) return 100;
  return whole.some(name => {
    const length = Math.min(joined(name).length, joined(guess).length);
    return length >= 4 && distance(joined(name), joined(guess)) <= (length >= 8 ? 2 : 1);
  }) ? 50 : 0;
}
