/*
 * Guess the Person from clues (pemilik, 28 Des 2026): one to five clues about a colleague (29 Des 2026:
 * "fleksibel bisa 2 saja bisa 3 bisa 1 juga"), from hard to easy, some with a detail photo. The first is worth 100 points and every next one 20 less; a wrong guess opens the next one too, a
 * nearly right one only asks to check the spelling. And until when both games in the train are open. Pure.
 */

/** What a person is worth at the first, second, ... clue. */
export const CLUE_WORTH = [100, 80, 60, 40, 20] as const;
/** The most clues a colleague can have. */
export const CLUE_COUNT = CLUE_WORTH.length;
export const CLUE_TEXT_MAX = 140;
export const NOTE_MAX = 120;

/** A clue as saved in mw_gts_spots.clues. */
export type StoredClue = { text: string; key: string | null };
/** A clue as a phone gets it, once it is open. */
export type ClueView = { text: string; imageUrl: string | null };

/** The saved clues, in order; a broken one keeps its place without text. */
export function cluesIn(value: unknown): StoredClue[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, CLUE_COUNT).map(item => {
    const row = (item ?? {}) as { text?: unknown; image_key?: unknown };
    return { text: typeof row.text === "string" ? row.text.trim() : "", key: typeof row.image_key === "string" && row.image_key ? row.image_key : null };
  });
}
/** The clues that are played: the ones with words, in order. An empty line in Admin is skipped. */
export const writtenClues = <T extends { text: string }>(clues: readonly T[]): T[] => clues.filter(clue => clue.text.trim());
/** A colleague can be guessed from one written clue on; the photos are extra. */
export const cluesReady = (clues: readonly { text: string }[]): boolean => writtenClues(clues).length > 0;

/** "3 clue", or "2 sampai 5 clue" when people differ. */
export function cluesPerPerson(counts: readonly number[]): string {
  if (!counts.length) return "";
  const least = Math.min(...counts), most = Math.max(...counts);
  return least === most ? `${most} clue` : `${least} sampai ${most} clue`;
}

/** Points for the right name with `open` clues on the screen: all of it for the full name, `score` percent for a nama panggilan. */
export const cluePoints = (open: number, score: number): number =>
  score >= 70 ? Math.round(((CLUE_WORTH[Math.min(Math.max(open, 1), CLUE_COUNT) - 1]) * score) / 100) : 0;

/** When a game is played, in words instead of a clock. */
export const playNote = (note: string, person: boolean): string =>
  note.trim() || (person ? "Dimainkan di tengah perjalanan." : "Dimainkan di awal perjalanan.");

/** Without a train on the way (a try before the day) a game stays open this long. */
export const GTS_OPEN_MINUTES = 60;
/** Open until the train arrives, a game counts down only its last hour (Layar TV, Lihat live). */
export const GTS_COUNTDOWN_SEC = 3600;
const BEFORE_TRAIN_MS = 3 * 3600_000;
export type Closing = { at: string; /** At the arrival of the train, by the ticket. */ arrival: boolean };

/** When a game opened now closes by itself: when the train arrives, from three hours before it leaves; otherwise in an hour. */
export function closingOf(trips: readonly { kind: string; startsAt: string | null; endsAt: string | null }[], now: Date): Closing {
  const at = now.getTime();
  const arrivals = trips.filter(trip => trip.kind === "kereta" && trip.startsAt && trip.endsAt && Date.parse(trip.startsAt) - BEFORE_TRAIN_MS <= at && at < Date.parse(trip.endsAt))
    .map(trip => Date.parse(trip.endsAt!));
  return arrivals.length
    ? { at: new Date(Math.max(...arrivals)).toISOString(), arrival: true }
    : { at: new Date(at + GTS_OPEN_MINUTES * 60_000).toISOString(), arrival: false };
}
