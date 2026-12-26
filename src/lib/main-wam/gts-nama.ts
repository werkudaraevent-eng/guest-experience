/*
 * Guess the Person (pemilik, 26 Des 2026): the photo shows one or more colleagues and the player types their
 * names, without choices. A full name earns more than a nama panggilan. What can be decided from the names alone
 * is decided here (right at once, also on a weak signal); the rest is for the AI (server/ai/tugas/nilai-nama.ts),
 * and `closeName` is the answer when no AI is reachable. Pure.
 */

/** 100: the full name; 70: the nama panggilan or one part of the name; 40: nearly; 0: someone else, or no name. */
export type NameScore = 0 | 40 | 70 | 100;
export type PersonName = { fullName: string; nickname?: string | null };

export const GUESS_NAME_MAX = 60;
/** The most colleagues one photo asks for. */
export const PHOTO_PEOPLE_MAX = 5;

const SEPARATOR = " & ";
/** The colleagues of a photo, saved as one text in the spot's name ("Raka Wiratama & Sekar Contoh"). */
export const peopleIn = (name: string): string[] => name.split("&").map(person => person.trim()).filter(Boolean).slice(0, PHOTO_PEOPLE_MAX);
export const peopleText = (people: readonly string[]): string => people.map(person => person.trim()).filter(Boolean).join(SEPARATOR);
/** "Raka", "Raka dan Sekar", "Raka, Sekar, dan Dimas". */
export const listNames = (names: readonly string[]): string =>
  names.length < 3 ? names.join(" dan ") : `${names.slice(0, -1).join(", ")}, dan ${names[names.length - 1]}`;

/** Names from the history books, so an example never points at a colleague. */
const EXAMPLES = [["Raden Ajeng Kartini", "Kartini"], ["Mohammad Hatta", "Hatta"], ["Cut Nyak Dien", "Cut Nyak"], ["Ki Hajar Dewantara", "Dewantara"], ["Sutan Sjahrir", "Sjahrir"]] as const;
/** The example answer of a level's photo when the panitia wrote none: another one for every level, with as many names as people. */
export function exampleAnswer(level: number, people: number): string {
  const at = (index: number) => EXAMPLES[(level - 1 + index) % EXAMPLES.length];
  if (people <= 1) return `${at(0)[0]} (nama lengkap) atau ${at(0)[1]} (panggilan)`;
  return listNames(Array.from({ length: people }, (_, index) => at(index)[0]));
}
/** An example that names someone in the photo would give the answer away. */
export function exampleTells(example: string, people: readonly string[]): boolean {
  const own = new Set(people.flatMap(person => plainName(person).split(" ")).filter(word => word.length > 2 && !COMMON.has(word)));
  return plainName(example).split(" ").some(word => own.has(word));
}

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

/** How many different words of a guess point at somebody: not an initial, not a name everybody carries. */
const telling = (words: readonly string[], own: ReadonlySet<string>) => new Set(words.filter(word => own.has(word) && word.length > 2 && !COMMON.has(word))).size;

/**
 * The score the names alone decide, or null when it takes judgement. Two words of a long name are its full name
 * (hardly anyone knows all five words of a colleague's name). `others` are the colleagues who are not meant.
 */
export function sureName(typed: string, person: PersonName, others: readonly PersonName[] = []): NameScore | null {
  const guess = plainName(typed);
  if (!guess) return 0;
  const words = guess.split(" ");
  const full = new Set(plainName(person.fullName).split(" "));
  if (joined(guess) === joined(plainName(person.fullName))) return 100;
  if (words.every(word => full.has(word)) && telling(words, full) > 1) return 100;
  if (isName(guess, person)) return 70;
  const own = new Set(namesOf(person).flatMap(name => name.split(" ")));
  const part = words.every(word => word.length > 1 && own.has(word));
  // Exactly what another colleague is called: that colleague is meant, unless this person carries the name too.
  if (others.some(other => isName(guess, other))) return part ? 40 : 0;
  const count = part ? telling(words, own) : 0;
  return count > 1 ? 100 : count === 1 ? 70 : null;
}

const near = (a: string, b: string) => {
  const length = Math.min(a.length, b.length);
  return length >= 4 && distance(a, b) <= (length >= 8 ? 2 : 1);
};

/** The score by spelling alone, for when the AI does not answer. */
export function closeName(typed: string, person: PersonName): NameScore {
  const guess = plainName(typed);
  if (joined(guess).length < 3) return 0;
  const full = plainName(person.fullName);
  if (sound(guess) === sound(full)) return 100;
  const names = namesOf(person);
  if (names.some(name => sound(name) === sound(guess))) return 70;
  const own = names.flatMap(name => name.split(" ")).filter(word => word.length > 2 && !COMMON.has(word));
  const words = guess.split(" ").filter(word => word.length > 1 && !COMMON.has(word));
  const same = words.map(word => own.find(name => sound(name) === sound(word)));
  if (words.length && same.every(Boolean)) return new Set(same.map(name => sound(name!))).size > 1 ? 100 : 70;
  if (names.some(name => near(joined(name), joined(guess)))) return 40;
  return words.length > 0 && words.every((word, index) => same[index] || own.some(name => near(name, word))) ? 40 : 0;
}

/** `scores[guess][person]` → each guess's score when every person is named once, matched so the player earns the most. */
export function bestScores(scores: readonly (readonly NameScore[])[]): NameScore[] {
  let best: { total: number; picks: NameScore[] } = { total: -1, picks: [] };
  const walk = (guess: number, used: ReadonlySet<number>, picks: NameScore[], total: number) => {
    if (guess === scores.length) {
      if (total > best.total) best = { total, picks };
      return;
    }
    scores[guess].forEach((score, person) => {
      if (score > 0 && !used.has(person)) walk(guess + 1, new Set([...used, person]), [...picks, score], total + score);
    });
    walk(guess + 1, used, [...picks, 0], total);
  };
  walk(0, new Set(), [], 0);
  return best.picks;
}

/** The part of the guess bonus the typed names earn: 1 when everyone in the photo is named in full. */
export const namesShare = (scores: readonly NameScore[], people: number): number => scores.reduce<number>((sum, score) => sum + score, 0) / (100 * Math.max(1, people));
