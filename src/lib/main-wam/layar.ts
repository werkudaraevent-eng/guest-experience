import { AWARD_SCREEN, type AwardScreenScene } from "./award-night";
import type { BingoGate } from "./bingo";
import type { TeamPhotoUrls } from "./kelompok-gambar";
import { KARAOKE_NAME } from "./games";
import type { RecapTv } from "./rekap";
import { sameRound, upcomingTurn, type KaraokeScreenMode, type KaraokeStatus, type Favorit, type OrderState, type Podium } from "./karaoke";

/*
 * Layar TV dan tampilan live lima game (26 Des 2026): what a big screen (/layar/{key}/{game}, no sign-in) and the
 * participants' live page (/wam2026/game/{game}/live) read. One shape per game, filled by the server
 * (src/lib/server/main-wam/layar.ts). Rules for what may be in it: counts and progress only, never points, ranks,
 * scores, a person's name, a spot's photo or an answer. Vote's three winners only after the panitia shows them.
 */

export const LAYAR_GAMES = ["guess-the-spot", "karaoke", "night-bingo", "wahana", "vote"] as const;
export type LayarGame = (typeof LAYAR_GAMES)[number];
export const isLayarGame = (value: unknown): value is LayarGame => (LAYAR_GAMES as readonly unknown[]).includes(value);

export const LAYAR_TITLES: Record<LayarGame, string> = {
  "guess-the-spot": "Games on Board",
  karaoke: KARAOKE_NAME,
  "night-bingo": "BNS Bingo Thriller",
  wahana: "Jatim Park Time Bank Race",
  vote: "Vote",
};

/** Every big screen: the five games and Award Night, which only the TV has (no Lihat live). */
export type TvScreen = LayarGame | typeof AWARD_SCREEN;
export const isTvScreen = (value: unknown): value is TvScreen => value === AWARD_SCREEN || isLayarGame(value);
export const TV_TITLES: Record<TvScreen, string> = { ...LAYAR_TITLES, [AWARD_SCREEN]: "Awarding Night" };

/** A big screen as Admin links to it. */
export type LayarLink = { game: TvScreen; title: string; path: string };

export type LayarPhase = "belum" | "jalan" | "selesai";
/** Participation of one kelompok, in the kelompok's own order (never sorted by it). */
export type LayarTeam = { number: number; name: string; done: number; total: number };
export type LayarPhoto = { id: string; url: string; title: string; team: { number: number; name: string } | null };
type Base = {
  /** The server's clock when this was read (ISO). */
  now: string;
  /** Mode demo's sample, not saved data. */
  sample: boolean;
  /** The kelompok's uploaded photos, for the TV only (a phone has them from the app's frame). */
  teamPhotos?: TeamPhotoUrls;
  /** Umumkan rekap was pressed: the big screen shows how the game ended instead. For the TV only. */
  closing?: RecapTv | null;
};

export type GtsLayar = Base & {
  game: "guess-the-spot";
  phase: LayarPhase;
  /** The game's name (gtsGameName); empty while none is made. */
  title: string;
  /** The session shows colleagues (Guess the Person): the name is typed. */
  person?: boolean;
  closesAt: string | null;
  /** Members who answered at least one level, per kelompok. */
  teams: LayarTeam[];
  /** Levels answered, of every member times every level. */
  levelsDone: number;
  levelsTotal: number;
};

export type LayarTurn = { id: string; order: number; /** 2: the second round. */ round: number; status: KaraokeStatus; /** Null while the room does not know who this is. */ team: { number: number | null; name: string } | null };
/** What a kelompok is judged on, with its percentage. */
export type LayarCriterion = { label: string; weight: number };
/** Someone who has sent a score: the photo they use in the app, else their initials. Never a name, and nobody who has yet to vote. */
export type LayarVoter = { id: string; initials: string; photo: string | null };
export type KaraokeLayar = Base & {
  game: "karaoke";
  mode: KaraokeScreenMode;
  teams: { number: number; name: string }[];
  turns: LayarTurn[];
  activeId: string | null;
  /** The kelompok on stage is being scored now. */
  voting: boolean;
  /** Who sent a score for the kelompok being scored, the first in front; participants and BOD together (owner, 28 Dec 2026). */
  voters: LayarVoter[];
  /** Everyone who may score. */
  total: number;
  /** Whether the room knows who sings when. */
  order: OrderState;
  /** When the wheel was started, while it turns. */
  shuffledAt: string | null;
  /** The stage screen only: the wheel whose whole order this reading shows for the first time, for the server to note. */
  orderTold?: string | null;
  criteria: LayarCriterion[];
  /** Only the places already told; null while the panitia keeps it closed. */
  podium: Podium | null;
  /** The vote for the favourite of the second round; while it is open `voters` and `total` are about it. */
  favorit: Favorit | null;
};

export type BingoLayar = Base & {
  game: "night-bingo";
  phase: LayarPhase;
  startsAt: string;
  endsAt: string;
  /** The panitia's Buka or Tutup while it counts (bingo.ts); reopened, there is no end to count down to. */
  gate?: BingoGate | null;
  venue: string;
  /** Squares sah, once per kelompok and square. */
  done: number;
  total: number;
  waiting: number;
  /** Names of the kelompok whose board is full; for the panitia's board, not drawn on the TV. */
  finished?: string[];
  photos: LayarPhoto[];
};

export type WahanaLayar = Base & {
  game: "wahana";
  /** From its session in the rundown; null without one, and then no countdown shows. */
  phase: LayarPhase | null;
  startsAt: string | null;
  endsAt: string | null;
  /** Rides with a photo sah, once per kelompok and ride. */
  done: number;
  waiting: number;
  rides: number;
  /** Rides with members holding a slot now, most people first. */
  riding: { id: string; name: string; people: number }[];
  photos: LayarPhoto[];
};

export type VoteStage = "kosong" | "siap" | "buka" | "tutup" | "hasil";
export type VoteLayar = Base & {
  game: "vote";
  stage: VoteStage;
  title: string;
  description: string;
  session: { index: number; total: number };
  options: { id: string; name: string; group: number | null }[];
  voters: number;
  total: number;
  teams: LayarTeam[];
  bod: { done: number; total: number };
  closesAt: string | null;
  /** Option ids, Juara 1, 2, 3; empty until the panitia shows the result. */
  winners: string[];
  /** Judged in turns: `voters`, `teams` and `bod` are about the option open now. */
  turns: boolean;
  activeId: string | null;
  /** What each option is judged on; empty = one score. */
  criteria: LayarCriterion[];
  /** Who judges: a share of 0 or 100 leaves one side out; "juri" = COE and BOD, counted together in `bod`, no criteria named. */
  judges: "semua" | "bod" | "peserta" | "juri";
};

export type LayarView = GtsLayar | KaraokeLayar | BingoLayar | WahanaLayar | VoteLayar;
/** Award Night, the one screen with points and ranks: from locked scores, only what is revealed (award-night.ts). */
export type AwardLayar = Base & { game: typeof AWARD_SCREEN; scene: AwardScreenScene };
export type TvView = LayarView | AwardLayar;

/** How many photos a screen shows. */
export const LAYAR_PHOTOS = 3;

/** Seconds from `now` to `end`; null without an end. */
export function secondsUntil(end: string | null, now: number): number | null {
  const at = end ? Date.parse(end) : NaN;
  return Number.isFinite(at) ? Math.max(0, Math.ceil((at - now) / 1000)) : null;
}

/** 252 gives "04:12"; from an hour up "1:04:12". */
export function countdownText(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => String(n).padStart(2, "0");
  const hours = Math.floor(s / 3600);
  return hours ? `${hours}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}` : `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

const WIB = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false });
/** An instant as "20.41" (WIB). */
export const wibClock = (iso: string | null): string => (iso && Number.isFinite(Date.parse(iso)) ? WIB.format(new Date(iso)).replace(":", ".") : "");

/** The session a screen shows: the open one, else the last one that ended, else the next. */
export function layarSession<T extends { phase: LayarPhase }>(sessions: readonly T[]): T | null {
  return sessions.find(s => s.phase === "jalan") ?? [...sessions].reverse().find(s => s.phase === "selesai") ?? sessions[0] ?? null;
}

type Order = Pick<KaraokeLayar, "turns" | "activeId">;
/** What a screen says while the order is not told yet. */
export const ORDER_CLOSED = "Urutannya diumumkan lewat roda di layar panggung.";
/** The performance the Karaoke screen is about; null before the first is called. */
export const layarTurn = (view: Order): LayarTurn | null => view.turns.find(t => t.id === view.activeId) ?? null;
/** What follows it. */
export const nextOnStage = (view: Order): LayarTurn | null => upcomingTurn(view.turns, view.activeId);
/** How a screen says that. */
export function nextText(view: Order): string {
  const next = nextOnStage(view);
  return next?.team ? `Berikutnya ${next.team.name}.` : next ? ORDER_CLOSED : "Semua kelompok sudah tampil. Terima kasih.";
}
/** The order a screen lists: the round now running, or the second one once the first is done, numbered from 1. */
export function listedTurns(view: Order): (LayarTurn & { place: number })[] {
  const now = layarTurn(view);
  return sameRound(view.turns, (now?.status === "selesai" ? upcomingTurn(view.turns, now.id) ?? now : now)?.id).map((turn, i) => ({ ...turn, place: i + 1 }));
}

const closingOf = (view: TvView) => ("closing" in view && view.closing ? view.closing.teams : []);
/** Photo addresses are signed anew on every read: keep the one already on screen, so an unchanged photo is not fetched again. */
export function keepPhotoUrls<T extends TvView>(before: TvView | null, next: T): T {
  if (!before) return next;
  const old = new Map([...("photos" in before ? before.photos : []), ...closingOf(before).flatMap(team => team.photo ?? [])].map(photo => [photo.id, photo.url]));
  const keep = <P extends { id: string; url: string }>(photo: P): P => ({ ...photo, url: old.get(photo.id) ?? photo.url });
  const closing = "closing" in next && next.closing ? { closing: { ...next.closing, teams: next.closing.teams.map(team => ({ ...team, photo: team.photo && keep(team.photo) })) } } : {};
  return { ...next, ...("photos" in next ? { photos: next.photos.map(keep) } : {}), ...closing };
}

/** A changed score moves its row in the database: whoever is already on screen keeps their place, the newcomers follow. */
export function keepVoterPlaces<T extends TvView>(before: TvView | null, next: T): T {
  if (before?.game !== "karaoke" || next.game !== "karaoke" || before.activeId !== next.activeId) return next;
  const place = new Map(before.voters.map((voter, i) => [voter.id, i]));
  const at = (id: string) => place.get(id) ?? place.size;
  return { ...next, voters: [...next.voters].sort((a, b) => at(a.id) - at(b.id)) };
}
