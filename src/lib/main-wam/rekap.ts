import { z } from "zod";
import { bingoPhase, type BingoHours } from "./bingo";
import { percentText } from "./karaoke";

/*
 * How a game ends (owner, 30 Dec 2026: "agar sinkron dengan di lapangan dan tidak hanya selesai dan sudah selesai").
 * A game that closed tells nobody anything by itself: the last photos are still being checked and everyone is walking.
 * The panitia press "Umumkan rekap" once everyone is together. The TV changes first, the phones follow PHONE_AFTER_TV_MS
 * later, and from then on the recap stays open. Before that the panitia already sees every kelompok's result and photos.
 * Pure; read and saved by src/lib/server/main-wam/rekap.ts.
 */

export const RECAP_GAMES = ["guess-the-spot", "night-bingo", "karaoke", "wahana", "olympics"] as const;
export type RecapGame = (typeof RECAP_GAMES)[number];
export const isRecapGame = (value: unknown): value is RecapGame => (RECAP_GAMES as readonly unknown[]).includes(value);

export const RECAP_TITLES: Record<RecapGame, string> = {
  "guess-the-spot": "Game di kereta",
  "night-bingo": "BNS Bingo Thriller",
  karaoke: "Karaoke Night",
  wahana: "Jatim Park Time Bank Race",
  olympics: "Gelanggang Nusantara",
};

/** The name each game's control has in its address (/wam2026/kelola/game/{name}); its results are one step deeper. */
export const RECAP_CONTROL: Record<RecapGame, string> = { "guess-the-spot": "gts", "night-bingo": "bingo", karaoke: "karaoke", wahana: "wahana", olympics: "olympics" };
export const recapOfControl = (name: string): RecapGame | null => RECAP_GAMES.find(game => RECAP_CONTROL[game] === name) ?? null;

export type RecapPhase = "belum" | "jalan" | "selesai";
/** `closedAt`: when it closed for the last time; null when nobody can say (Gelanggang Nusantara ends with its last juara). */
export type RecapDoor = { phase: RecapPhase; closedAt: string | null; /** Mode uji, before the game's own hours: the penguji may try the whole flow. */ rehearsal?: boolean };

/* ── The press, and who follows when ──────────────────────────────────────────────────────────── */

/** What the button saved, and when a big screen first read it. */
export type RecapPress = { at: string; seenAt: string | null };
export const PHONE_AFTER_TV_MS = 5_000;
/** No big screen read it within this time: there is none here, so the phones go ahead. A screen asks every 5 seconds. */
export const NO_TV_MS = 15_000;
/** Gelanggang Nusantara has no big screen to wait for. */
export const hasRecapTv = (game: RecapGame): boolean => game !== "olympics";

/** From when the phones may show it (ms). */
export function phonesFrom(game: RecapGame, { at, seenAt }: RecapPress): number {
  const pressed = Date.parse(at);
  if (!hasRecapTv(game)) return pressed;
  const alone = pressed + NO_TV_MS;
  return seenAt ? Math.min(alone, Date.parse(seenAt) + PHONE_AFTER_TV_MS) : alone;
}

/** A press counts for the closing it followed: a game opened again, or a rehearsal before the event, needs a new one. */
export function pressInForce(press: RecapPress | null, door: RecapDoor): RecapPress | null {
  if (!press || door.phase !== "selesai") return null;
  return door.closedAt && Date.parse(press.at) < Date.parse(door.closedAt) ? null : press;
}

/**
 * BNS and Jatim Park: over when their session ends, or when the panitia lock them during it. Locking again after the end
 * is tidying up, not a second end: the recap already told stays. Before the session a lock ends nothing.
 */
export function photoGameDoor(hours: BingoHours | null, now: number): RecapDoor {
  if (!hours) return { phase: "belum", closedAt: null };
  const { startsAt, endsAt, gate } = hours, phase = bingoPhase(hours, now);
  if (phase !== "selesai") return { phase, closedAt: null };
  if (now < Date.parse(startsAt)) return { phase: "belum", closedAt: null };
  const at = Math.min(Date.parse(endsAt), gate ? Date.parse(gate.at) : Infinity);
  return { phase, closedAt: new Date(Math.max(Date.parse(startsAt), at)).toISOString() };
}

/* ── What a recap holds ───────────────────────────────────────────────────────────────────────── */

/** One mission or ride: approved, sent and still waiting for the panitia, or not done. `photo` null: none to show. */
export type RecapTile = { id: string; title: string; state: "sah" | "dicek" | "kosong"; photo: string | null };
export type RecapFact = { label: string; value: string };
export type RecapTeam = {
  number: number;
  name: string;
  /** "8 dari 9 misi sah" */
  headline: string;
  /** The same in a list: "8 dari 9 misi". */
  short: string;
  /** Since when everything is done (BNS); null while something is left. */
  finishedAt: string | null;
  /** Photos of this kelompok that wait for the panitia. */
  waiting: number;
  facts: RecapFact[];
  tiles: RecapTile[];
};

/** Before the press, for the panitia: `wait` holds the button back. */
export type RecapCheck = { label: string; value: string; wait: boolean };
/** The panitia's screen of one game. */
export type RecapBoard = {
  game: RecapGame;
  phase: RecapPhase;
  closedAt: string | null;
  rehearsal: boolean;
  sample: boolean;
  checks: RecapCheck[];
  /** Why it cannot be announced now; null when it can. */
  blocked: string | null;
  /** What the MC may say. */
  mc: string;
  teams: RecapTeam[];
  /** The press in force. `onTv`: a big screen has it. `phonesAt`: when the phones may show it. */
  told: { at: string; onTv: boolean; phonesAt: string } | null;
};

/** What holds the button back, the first reason only. */
export function recapBlocked(game: RecapGame, phase: RecapPhase, checks: readonly RecapCheck[]): string | null {
  if (phase === "belum") return "Game ini belum mulai.";
  if (phase === "jalan") return game === "karaoke" ? "Buka podium sampai juaranya dulu." : game === "olympics" ? "Lengkapi juara semua cabang dulu." : "Tutup gamenya dulu, atau tunggu waktunya habis.";
  return checks.some(check => check.wait) ? "Periksa dulu foto yang masih menunggu." : null;
}

/** A participant's page. */
export type RecapView = {
  game: RecapGame;
  title: string;
  /** What everyone did together. */
  headline: string;
  team: RecapTeam | null;
  /** Only this person's own part. */
  mine: RecapFact[];
  /** Karaoke: the ranking the podium told; Gelanggang Nusantara: the medal table. Best first. */
  ranking: { number: number; name: string; rank: number | null; value: string }[];
  /** Karaoke: Penampilan Favorit, once told. */
  favorit: string | null;
};

/** The TV once it is announced: no points, no ranking, no count per kelompok. */
export type RecapTv = { at: string; title: string; headline: string; teams: { number: number; name: string; photo: { id: string; url: string } | null }[] };

/* ── Words ────────────────────────────────────────────────────────────────────────────────────── */

const WORDS = ["nol", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
export const countWord = (n: number): string => WORDS[n] ?? n.toLocaleString("id-ID");
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** What everyone did together, in numbers. `total` is counted over all kelompok. */
export type RecapSum = { teams: number; total: number; finished?: number; rounds?: number };

/** The big line on the TV and on top of the phones' recap. */
export function recapHeadline(game: RecapGame, { teams, total, rounds = 1 }: RecapSum): string {
  const all = `${countWord(teams)} kelompok`, count = total.toLocaleString("id-ID");
  switch (game) {
    case "guess-the-spot": return `${count} tebakan, ${all}, satu kereta`;
    case "night-bingo": return `${count} misi, ${all}, satu malam`;
    case "wahana": return `${count} wahana, ${all}, satu hari`;
    case "karaoke": return capital(`${all}, ${rounds > 1 ? `${countWord(rounds)} putaran, ` : ""}satu panggung`);
    case "olympics": return capital(`${all}, ${countWord(total)} cabang, satu gelanggang`);
  }
}

/** Two sentences for the MC, true to what is saved. */
export function mcLine(game: RecapGame, { teams, total, finished = 0 }: RecapSum): string {
  const look = hasRecapTv(game) ? "Lihat layar, lalu buka HP kalian." : "Buka HP kalian untuk melihat rekapnya.";
  const count = total.toLocaleString("id-ID");
  switch (game) {
    case "guess-the-spot": return `Sepanjang perjalanan tadi kita menjawab ${count} tebakan. ${look}`;
    case "night-bingo": {
      const full = finished === teams && teams > 0 ? "Semua kelompok menyelesaikan semua misinya. " : finished ? `${capital(countWord(finished))} kelompok menyelesaikan semua misinya. ` : "";
      return `Malam ini kita menyelesaikan ${count} misi. ${full}${look}`;
    }
    case "wahana": return `Hari ini kita menaklukkan ${count} wahana. ${look}`;
    case "karaoke": return `Semua kelompok sudah tampil malam ini. ${look}`;
    case "olympics": return `Semua cabang sudah selesai. ${look}`;
  }
}

/** The notification on the phones; a tap opens the recap. */
export const recapNote = (game: RecapGame): { title: string; body: string } =>
  ({ title: `Rekap ${RECAP_TITLES[game]} sudah ada`, body: "Ketuk untuk melihat hasil kelompokmu." });

export const pointsFact = (label: string, points: number): RecapFact => ({ label, value: points.toLocaleString("id-ID") });
export const karaokeValue = (percent: number | null | undefined): string => percentText(percent ?? null) || "Belum dinilai";

export const recapActionSchema = z.object({ action: z.enum(["umumkan", "tarik"]) }).strict();

/** Photo addresses are signed anew on every read: the one already on screen stays, so an unchanged photo is not fetched again. */
export function keepRecapPhotos(before: readonly RecapTeam[], next: RecapTeam[]): RecapTeam[] {
  const old = new Map(before.flatMap(team => team.tiles.flatMap(tile => (tile.photo ? [[tile.id, tile.photo] as const] : []))));
  return next.map(team => ({ ...team, tiles: team.tiles.map(tile => ({ ...tile, photo: tile.photo && (old.get(tile.id) ?? tile.photo) })) }));
}
