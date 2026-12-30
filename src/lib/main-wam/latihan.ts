import { z } from "zod";
import { dayClock } from "./panitia/format";
import type { MainWamSettings, MainWamViewer } from "./types";

/*
 * Latihan (30 Des 2026, permintaan pemilik): while the app is open to everyone, the penguji and Panitia WAM play a game that
 * is still closed to participants. A practice starts only on a game nobody has played, and what it leaves is wiped when it
 * ends, so a participant's result is never in it. Kept in mw_latihan (migration 202612300030); the rules here are pure,
 * the server's part is src/lib/server/main-wam/latihan.ts and kunci.ts.
 */

/** Every game with a lock but Misi: a mission has hours of its own, and its results sit among the points of the real event. */
export const PRACTICE_GAMES = ["guess-the-spot", "karaoke", "night-bingo", "wahana", "vote", "kuis"] as const;
export type PracticeGame = (typeof PRACTICE_GAMES)[number];
export const isPracticeGame = (game: string): game is PracticeGame => (PRACTICE_GAMES as readonly string[]).includes(game);

export type Practice = { at: string; until: string };
/** The practices not wiped yet, by game. */
export type Practices = Partial<Record<PracticeGame, Practice>>;

/** Long enough for a day of trying; a forgotten one ends by itself. */
const LONGEST_MS = 12 * 3_600_000;
/** It is over this long before the session, and is not worth starting with less than this left. */
const BEFORE_SESSION_MS = 30 * 60_000;

/** When a practice started now ends by itself; null when the game's session is too near. */
export function practiceUntil(hours: { startsAt: string; endsAt: string } | null, now: number): number | null {
  const longest = now + LONGEST_MS;
  if (!hours || now >= Date.parse(hours.endsAt)) return longest;
  const until = Math.min(longest, Date.parse(hours.startsAt) - BEFORE_SESSION_MS);
  return until - now < BEFORE_SESSION_MS ? null : until;
}

export function parsePractices(rows: readonly { game?: unknown; started_at?: unknown; ends_at?: unknown }[]): Practices {
  const out: Practices = {};
  for (const { game, started_at, ends_at } of rows) {
    if (typeof game === "string" && isPracticeGame(game) && typeof started_at === "string" && typeof ends_at === "string") out[game] = { at: started_at, until: ends_at };
  }
  return out;
}

type Settings = Pick<MainWamSettings, "mode" | "latihan">;
type Context = { settings: Settings; viewer: Pick<MainWamViewer, "tester"> };

export const practising = (settings: Settings, game: string, now = Date.now()): boolean => {
  const practice = isPracticeGame(game) ? settings.latihan?.[game] : undefined;
  return !!practice && now < Date.parse(practice.until);
};
/** This person tries the game outside its hours: everyone in mode uji (only the penguji get in then), else a penguji during its practice. */
export const triesGame = ({ settings, viewer }: Context, game: PracticeGame): boolean => settings.mode === "uji" || (!!viewer.tester && practising(settings, game));
/** What this game holds now is a practice this person must not learn of, also while it still waits to be wiped. */
export const hiddenPractice = ({ settings, viewer }: Context, game: string): boolean => !viewer.tester && isPracticeGame(game) && !!settings.latihan?.[game];

/** The game a note of the app leads to: its own screen, its control or its recap. */
export function gameOfLink(link: string): PracticeGame | null {
  const [, game, control, quiz] = /^\/(?:wam2026|wam(?:\/acara)?)\/(?:game\/([\w-]+)|kelola\/game\/([\w-]+)|(kuis)\/)/.exec(link) ?? [];
  const name = quiz ?? game ?? (control === "bingo" ? "night-bingo" : control === "gts" ? "guess-the-spot" : control);
  return name && isPracticeGame(name) ? name : null;
}
export const PRACTICE_MARK = "Latihan";
export const practiceTitle = (title: string): string => (title.startsWith(PRACTICE_MARK) ? title : `${PRACTICE_MARK}: ${title}`);

/* ── The panel in Panitia and Admin ───────────────────────────────────────────────────────────── */

export const practiceText = ({ until }: Practice, now: Date = new Date()): string =>
  `Latihan: hanya penguji dan Panitia WAM yang bisa masuk. Selesai sendiri ${dayClock(until, now)}.`;

export function practiceAsk(name: string, on: boolean): { title: string; body: string; confirmLabel: string } {
  return on
    ? { title: `Mulai latihan ${name}?`, body: "Penguji dan Panitia WAM mendapat notifikasi dan bisa masuk. Peserta lain tetap melihat game terkunci. Semua hasil latihan dihapus saat latihan selesai.", confirmLabel: "Mulai latihan" }
    : { title: `Selesaikan latihan ${name}?`, body: "Hasil latihan dihapus dan game kembali seperti sebelum latihan.", confirmLabel: "Selesai" };
}

/** Why the server refuses a practice. */
export const PRACTICE_REFUSED = {
  uji: "Dalam mode uji, penguji sudah bisa mencoba semua game.",
  terbuka: "Game ini sedang terbuka untuk peserta, jadi tidak bisa dipakai latihan.",
  dekat: "Sesi game ini sudah terlalu dekat untuk latihan.",
  berisi: "Game ini sudah punya hasil dari peserta, jadi tidak bisa dipakai latihan.",
} as const;

export const practiceInputSchema = z.object({ game: z.enum(PRACTICE_GAMES), latihan: z.boolean() }).strict();
