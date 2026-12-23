/*
 * Navigator WAM, Cemilan peserta (owner, 23 Dec 2026): the participants' favourite snacks for the Navigators who
 * prepare them. Made ONLY of two questionnaire answers: 21b (free text, favourite food or snack) and 21c (multi
 * choice, snacks and drinks). Allergies, phobias, health, diet, sleep and contacts never reach this page: the
 * server reads no other key (src/lib/server/main-wam/navigator/snacks.ts).
 */

/** The only questionnaire keys this page reads: 21b free text, 21c the snack and drink list. */
export const SNACK_KEYS = ["21b", "21c"] as const;
export const SNACK_TEXT_KEY = "21b";
export const SNACK_PICKS_KEY = "21c";

/** One participant: their 21b text ("" when not answered) and their 21c picks. */
export type SnackPerson = { id: string; name: string; department: string; photo: string | null; favourite: string; picks: string[] };
export type SnackTally = { option: string; count: number };

export type SnacksView =
  | {
    state: "ok";
    /** WAM participants counted (Navigators themselves are not). */
    participants: number;
    /** People who answered 21b or 21c. */
    answered: number;
    /** People who picked anything in 21c (the bars' whole). */
    pickers: number;
    /** 21c, most picked first. */
    tally: SnackTally[];
    /** Everyone counted, by name. */
    people: SnackPerson[];
  }
  /** No questionnaire (or no 21b/21c in it) yet. */
  | { state: "waiting" }
  | { state: "failed" };

/**
 * How many people picked each 21c option, most first; a tie keeps the questionnaire's order. Every option of the
 * question is counted (0 included), and a pick that is not one of them (an old option) is counted after them.
 */
export function tallySnacks(options: readonly string[], people: readonly { picks: readonly string[] }[]): SnackTally[] {
  const counts = new Map<string, number>(options.map(option => [option, 0]));
  for (const person of people) for (const pick of new Set(person.picks)) counts.set(pick, (counts.get(pick) ?? 0) + 1);
  const order = [...counts.keys()];
  return [...counts].map(([option, count]) => ({ option, count }))
    .sort((a, b) => b.count - a.count || order.indexOf(a.option) - order.indexOf(b.option));
}

const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Per orang's search: a name (or department) that holds every word typed, ignoring case and accents. */
export function searchSnackPeople<T extends Pick<SnackPerson, "name" | "department">>(people: readonly T[], query: string): T[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [...people];
  return people.filter(person => { const hay = fold(`${person.name} ${person.department}`); return words.every(word => hay.includes(word)); });
}
