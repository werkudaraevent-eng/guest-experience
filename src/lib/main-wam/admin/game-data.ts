import { z } from "zod";
import { layarPath } from "../../routes";
import { KARAOKE_CRITERIA, KARAOKE_SECOND_CRITERIA, karaokeCriteriaSchema, type KaraokeCriteria } from "../karaoke";
import { DEFAULT_BOD_WEIGHT } from "../penilaian";
import { PLAIN_VOTE, voteFields, type VoteSettings } from "../vote";
import { CLUE_COUNT, CLUE_TEXT_MAX, NOTE_MAX, type ClueView } from "../gts-clue";
import { sampleLocks, type GameLock } from "../kunci";
import { LAYAR_GAMES, LAYAR_TITLES, type LayarLink } from "../layar";
import { SAMPLE_GTS_SPOTS, type GtsSpotCategory } from "./sample-admin-v2";
import {
  SAMPLE_BINGO_CELLS,
  SAMPLE_CLUES,
  SAMPLE_GROUPS_V2,
  SAMPLE_GTS_SESSIONS,
  SAMPLE_KARAOKE_TURNS,
  SAMPLE_VOTE_SESSIONS,
  SAMPLE_WAHANA_RIDES,
} from "../sample-v2";

/*
 * Admin WAM 2026 → Game dan WLM: what the page shows and every change it can ask for. The server
 * reads it from the game tables (mw_gts_*, mw_wahana_rides, mw_bingo_*, mw_karaoke_*, mw_vote_*)
 * and answers every change with the whole page again. The dev preview builds the same shape from
 * the sample data.
 */

export type GameStatus = "belum" | "dibuka" | "selesai";
export type RideTier = "Ekstrem" | "Adrenalin" | "Seru" | "Santai";
export type BingoCategory = "Rides" | "Arcade" | "Landmark" | "Chill";
export type BattleStatus = "menunggu" | "berlangsung" | "selesai";

export type GameSpot = { id: string; name: string; category: GtsSpotCategory; imageUrl: string | null; distractors: string[]; /** Kategori teman: the lines of the form in order, up to five; only the written ones are played. */ clues: ClueView[]; active: boolean };
export type GameSlot = { level: number; label: string; grid: number; targetSec: number; pointsFast: number; pointsSlow: number; guessBonus: number; spotId: string | null };
/** A question of a game besides the ones in its slots: the hard boards (from 4 × 4) draw it, or the easy ones. */
export type GameExtra = { spotId: string; hard: boolean };
export type GameGtsSession = { id: string; title: string; status: GameStatus; window: string; /** What participants read about when to play; empty: the app's own words. */ note: string; /** Opens by itself from then on. */ autoOpenAt: string | null; levels: GameSlot[]; extras: GameExtra[] };
export type GameRide = {
  id: string; name: string; tier: RideTier; points: number; heightReq: string; photoRule: string;
  slotsPerGroup: number; active: boolean; reserve: boolean; imageUrl: string | null;
  /** What the ride is, in one sentence. */
  about: string;
};
export type GameBingoCell = { id: string; row: number; col: number; category: BingoCategory; title: string; description: string; points: number;
  /** Where the mission is played (empty: anywhere in BNS), what one does there, and its photo. */
  placeName: string; about: string; imageUrl: string | null };
export type GameBingoSettings = { aiPass: number; aiReview: number; maxRetries: number };
export type GameGroup = { id: string; number: number; name: string };
/** One Karaoke performance: one kelompok on stage. */
export type GameTurn = { id: string; time: string; groupId: string | null; status: BattleStatus };
export type GameKaraokeState = { includeStandings: boolean; bodWeight: number | null; criteria: KaraokeCriteria };
export type GameVoteOption = { id: string; label: string };
export type GameVote = { id: string; title: string; description: string; durationMin: number; status: GameStatus; options: GameVoteOption[]; voters: number; settings: VoteSettings };
export type GameWlmRow = { employeeId: string; name: string; group: string; personal: number };

export type GameAdminData = {
  spots: GameSpot[];
  gtsSessions: GameGtsSession[];
  /** Migration 202612280050 has run: extra questions, clues, and when a game opens can be saved. */
  bank: boolean;
  rides: GameRide[];
  bingo: GameBingoCell[];
  bingoSettings: GameBingoSettings;
  /** When the BNS game is played, with the last Buka or Tutup while it counts. */
  /** Kunci game, as it stood when the page was read. */
  locks: GameLock[];
  /** Mode uji: every game can be tried, so Kunci game offers no practice. */
  testing?: boolean;
  groups: GameGroup[];
  turns: GameTurn[];
  /** The wheel has told the room who sings when, so no new order is drawn. */
  orderTold?: boolean;
  karaoke: GameKaraokeState;
  votes: GameVote[];
  /** Migration 202612260021 has run: a vote's settings and the Karaoke criteria can be saved. */
  flexible: boolean;
  /** Everyone in a kelompok (the people who can vote). */
  totalVoters: number;
  wlm: GameWlmRow[];
  /** Each game's big screen; empty while the server has no secret to sign the links with. */
  layar: LayarLink[];
};

/** The five slots of a Guess the Spot session as they start: level 5 is the bonus round. */
export const GTS_LEVEL_DEFAULTS = [
  { level: 1, grid: 2, targetSec: 60, pointsFast: 45, pointsSlow: 27, guessBonus: 50 },
  { level: 2, grid: 3, targetSec: 120, pointsFast: 60, pointsSlow: 36, guessBonus: 50 },
  { level: 3, grid: 4, targetSec: 180, pointsFast: 85, pointsSlow: 51, guessBonus: 50 },
  { level: 4, grid: 5, targetSec: 300, pointsFast: 110, pointsSlow: 66, guessBonus: 50 },
  { level: 5, grid: 6, targetSec: 480, pointsFast: 30, pointsSlow: 18, guessBonus: 20 },
] as const;
export const levelLabel = (level: number) => (level === 5 ? "Bonus" : `Tingkat ${level}`);

export const BINGO_SIZE = 4;
export const BINGO_DEFAULTS: GameBingoSettings = { aiPass: 85, aiReview: 50, maxRetries: 5 };
export const KARAOKE_DEFAULTS: GameKaraokeState = { includeStandings: true, bodWeight: DEFAULT_BOD_WEIGHT, criteria: { ...KARAOKE_CRITERIA, second: KARAOKE_SECOND_CRITERIA } };

const id = z.string().uuid();
/** A performance: a row, or the second kelompok of a row still saved as a pair (secondTurnId). */
const turnId = z.string().min(1).max(64);
const text = (max: number) => z.string().trim().max(max);
const name = (max: number) => z.string().trim().min(1).max(max);
const status = z.enum(["belum", "dibuka", "selesai"]);

/** Every change the page sends (PUT), one item at a time. */
export const gameActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("spot_save"),
    id: id.optional(),
    name: name(80),
    category: z.enum(["lokasi", "meme", "teman", "lainnya"]),
    distractors: z.array(text(80)).max(5),
    /** "teman": one to five clues, from hard to easy; their photos are sent on their own (POST, kind "clue"). */
    clues: z.array(text(CLUE_TEXT_MAX)).max(CLUE_COUNT).optional(),
    /** "teman": the game this colleague joins, when not in it yet. */
    gameId: id.optional(),
    active: z.boolean(),
  }),
  z.object({ action: z.literal("spot_delete"), id }),
  z.object({ action: z.literal("clue_photo_remove"), id, clue: z.number().int().min(1).max(CLUE_COUNT) }),
  z.object({ action: z.literal("gts_session_rename"), id, title: name(80) }),
  z.object({ action: z.literal("gts_session_add"), title: name(80) }),
  z.object({ action: z.literal("gts_session_status"), id, status }),
  z.object({ action: z.literal("gts_session_play"), id, note: text(NOTE_MAX), autoOpenAt: z.iso.datetime({ offset: true }).nullable() }),
  z.object({ action: z.literal("gts_session_delete"), id }),
  z.object({
    action: z.literal("gts_slot_save"),
    sessionId: id,
    level: z.number().int().min(1).max(5),
    grid: z.number().int().min(2).max(8),
    targetSec: z.number().int().min(10).max(1800),
    spotId: id.nullable(),
  }),
  z.object({ action: z.literal("gts_bank_save"), sessionId: id, spotId: id, hard: z.boolean() }),
  z.object({ action: z.literal("gts_bank_remove"), sessionId: id, spotId: id }),
  z.object({
    action: z.literal("ride_save"),
    id: id.optional(),
    name: name(80),
    tier: z.enum(["Ekstrem", "Adrenalin", "Seru", "Santai"]),
    points: z.number().int().min(1).max(10_000),
    heightReq: text(80),
    photoRule: text(300),
    about: text(200),
    slotsPerGroup: z.number().int().min(1).max(10),
    active: z.boolean(),
    reserve: z.boolean(),
  }),
  z.object({ action: z.literal("ride_active"), id, active: z.boolean() }),
  z.object({ action: z.literal("ride_delete"), id }),
  z.object({
    action: z.literal("bingo_cell_save"),
    row: z.number().int().min(0).max(BINGO_SIZE - 1),
    col: z.number().int().min(0).max(BINGO_SIZE - 1),
    category: z.enum(["Rides", "Arcade", "Landmark", "Chill"]),
    title: name(80),
    description: text(300),
    placeName: text(80),
    about: text(200),
    points: z.number().int().min(1).max(10_000),
  }),
  z.object({ action: z.literal("bingo_cell_clear"), row: z.number().int().min(0).max(BINGO_SIZE - 1), col: z.number().int().min(0).max(BINGO_SIZE - 1) }),
  z.object({
    action: z.literal("bingo_settings"),
    aiPass: z.number().int().min(50).max(100),
    aiReview: z.number().int().min(0).max(99),
    maxRetries: z.number().int().min(1).max(10),
  }).refine(value => value.aiReview < value.aiPass, { message: "Ambang tinjau harus lebih kecil dari ambang lolos." }),
  z.object({
    action: z.literal("karaoke_save"),
    id: turnId.optional(),
    /** From 1: where it sings. The others move along. */
    place: z.number().int().min(1).max(200),
    groupId: id,
    status: z.enum(["menunggu", "berlangsung", "selesai"]),
  }),
  z.object({ action: z.literal("karaoke_delete"), id: turnId }),
  /** Draws who sings when; the order stays as it is from there, for the wheel to tell. */
  z.object({ action: z.literal("karaoke_shuffle") }),
  z.object({ action: z.literal("karaoke_state"), includeStandings: z.boolean(), bodWeight: z.number().int().min(0).max(100).nullable(), criteria: karaokeCriteriaSchema }),
  z.object({ action: z.literal("vote_save"), ...voteFields, status }),
  z.object({ action: z.literal("vote_delete"), id }),
  z.object({ action: z.literal("layar_ganti") }),
]);
export type GameAction = z.infer<typeof gameActionSchema>;

/** The dev preview: the same page from the sample data (nothing is saved there). */
export function sampleGameAdminData(): GameAdminData {
  const groups = SAMPLE_GROUPS_V2.map((group, index) => ({ id: `g-${index + 1}`, number: index + 1, name: group.name }));
  const groupId = (label: string) => groups.find(group => group.name === label)?.id ?? null;
  return {
    spots: SAMPLE_GTS_SPOTS.map(spot => ({ ...spot, distractors: [...spot.distractors], clues: spot.category === "teman" ? SAMPLE_CLUES.map(text => ({ text, imageUrl: null })) : [] })),
    bank: true,
    gtsSessions: SAMPLE_GTS_SESSIONS.map(session => ({
      id: session.id,
      extras: [],
      note: "",
      autoOpenAt: null,
      title: session.title,
      status: session.status === "open" ? "dibuka" : "belum",
      window: session.exampleWindow,
      levels: session.levels.map((level, lIdx) => ({
        level: level.level, label: level.label, grid: level.grid, targetSec: level.targetSec,
        pointsFast: level.pointsFast, pointsSlow: level.pointsSlow, guessBonus: level.guessBonus,
        spotId: (session.person ? SAMPLE_GTS_SPOTS.filter(spot => spot.category === "teman")[lIdx]?.id : SAMPLE_GTS_SPOTS[lIdx].id) ?? null,
      })),
    })),
    rides: SAMPLE_WAHANA_RIDES.map((ride, idx) => ({
      id: ride.id, name: ride.name, tier: ride.tier as RideTier, points: ride.points, heightReq: ride.heightReq,
      photoRule: "Foto kelompok terlihat papan nama wahana.", slotsPerGroup: 3, active: ride.active, reserve: Boolean(ride.reserve),
      about: "", imageUrl: `/wam/demo/foto-${String((idx % 8) + 1).padStart(2, "0")}.svg`,
    })),
    bingo: SAMPLE_BINGO_CELLS.map(cell => ({
      id: cell.id, row: cell.row, col: cell.col, category: cell.category as BingoCategory, title: cell.title,
      description: `Bukti foto kategori ${cell.category} di area Batu Night Spectacular.`, points: cell.points, placeName: "", about: "", imageUrl: null,
    })),
    bingoSettings: BINGO_DEFAULTS, locks: sampleLocks(),
    groups,
    turns: SAMPLE_KARAOKE_TURNS.map(turn => ({ id: turn.id, time: turn.time, groupId: groupId(turn.group), status: turn.status })),
    karaoke: KARAOKE_DEFAULTS,
    votes: SAMPLE_VOTE_SESSIONS.map(vote => ({
      id: vote.id, title: vote.title, description: vote.description, durationMin: vote.durationMin, settings: PLAIN_VOTE,
      status: vote.status === "dibuka" ? "dibuka" : vote.status === "selesai" ? "selesai" : "belum",
      options: groups.map(group => ({ id: `${vote.id}-${group.id}`, label: group.name })), voters: vote.votersCount,
    })),
    flexible: true,
    totalVoters: 57,
    wlm: [],
    layar: LAYAR_GAMES.map(game => ({ game, title: LAYAR_TITLES[game], path: layarPath("contoh", game) })),
  };
}
