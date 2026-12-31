import { z } from "zod";
import { EMPTY_SCORES, type DetailedStanding, type GroupDetail, type GroupScores, type GroupStanding } from "./klasemen";
import { raceOf } from "./klasemen-race";

/*
 * Award Night (owner, 27 Dec 2026): the score lock, the ranking on the big screen, and the Karaoke Top 3 that performs
 * again. One screen (/layar/{key}/award-night) shows one scene at a time; Admin → Moderasi & Acara picks it. The ranking
 * is only ever shown from locked scores, and the server sends the screen no row that is not revealed yet. Pure.
 */

export const AWARD_SCREEN = "award-night";
/** How many kelompok perform again. */
export const KARAOKE_TOP = 3;

export type AwardScene =
  | { kind: "kosong" }
  /** The three that perform again, in the kelompok's own order: who came first is not told. */
  | { kind: "karaoke" }
  | { kind: "tampil"; groupId: string }
  /** Revealed from the last place up to this position (1 = the winner). */
  | { kind: "peringkat"; position: number }
  | { kind: "final" };

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
export const sceneText = (scene: AwardScene): string =>
  scene.kind === "tampil" ? `tampil:${scene.groupId}` : scene.kind === "peringkat" ? `peringkat:${scene.position}` : scene.kind;
/** The saved scene; anything that cannot be read is the empty one. */
export function parseScene(value: unknown): AwardScene {
  const text = typeof value === "string" ? value : "";
  if (text === "karaoke" || text === "final") return { kind: text };
  const performer = new RegExp(`^tampil:(${UUID})$`, "i").exec(text);
  if (performer) return { kind: "tampil", groupId: performer[1] };
  const place = /^peringkat:([1-9]\d?)$/.exec(text);
  return place ? { kind: "peringkat", position: Number(place[1]) } : { kind: "kosong" };
}
/** A scene that tells the ranking: needs the lock. */
export const tellsRanking = (scene: AwardScene): boolean => scene.kind === "peringkat" || scene.kind === "final";

/** The reveal, one press at a time: last place first, then the full table. Null after the last step. */
export function nextReveal(scene: AwardScene, count: number): AwardScene | null {
  if (scene.kind === "final" || count < 1) return null;
  if (scene.kind !== "peringkat") return { kind: "peringkat", position: count };
  return scene.position > 1 ? { kind: "peringkat", position: Math.min(scene.position - 1, count) } : { kind: "final" };
}
/** One step back; null where there is none. */
export function previousReveal(scene: AwardScene, count: number): AwardScene | null {
  if (scene.kind === "final") return { kind: "peringkat", position: 1 };
  if (scene.kind !== "peringkat") return null;
  return scene.position < count ? { kind: "peringkat", position: scene.position + 1 } : { kind: "kosong" };
}

/** `position` is the row in the table; `rank` is what is said (kelompok with the same total share it). */
export type AwardRow = { id: string; position: number; rank: number; number: number; name: string; total: number };
export const awardRows = (groups: readonly GroupStanding[]): AwardRow[] =>
  raceOf(groups, null).rows.map((row, i) => ({ id: row.id, position: i + 1, rank: row.rank ?? i + 1, number: row.number, name: row.name, total: row.total }));
export const placeLabel = (rank: number): string => (rank <= 3 ? `Juara ${rank}` : `Peringkat ${rank}`);

/* ── The locked scores ────────────────────────────────────────────────────────────────────────── */

/** `detail`: how the points came about, kept with the lock so the explanation matches the locked total. A lock from before 31 Dec 2026 has none. */
export type LockedGroup = { id: string; number: number; name: string; scores: GroupScores; detail?: GroupDetail };
export type ScoreSnapshot = { groups: LockedGroup[]; karaoke: string[] };

export const snapshotOf = (groups: readonly DetailedStanding[], karaoke: readonly { id: string }[]): ScoreSnapshot =>
  ({ groups: groups.map(({ id, number, name, scores, detail }) => ({ id, number, name, scores, ...(detail ? { detail } : {}) })), karaoke: karaoke.map(item => item.id) });

const ownSchema = z.object({ gts: z.number(), misi: z.number(), momen: z.number(), karbon: z.number() });
const detailSchema = z.object({ members: z.number(), misiTogether: z.number(), sums: ownSchema, people: z.record(z.string(), ownSchema.partial()).optional() });
const snapshotSchema = z.object({
  // A detail that cannot be read is left out: the locked points still show.
  groups: z.array(z.object({ id: z.string().min(1), number: z.number(), name: z.string(), scores: z.record(z.string(), z.number()), detail: detailSchema.optional().catch(undefined) })).min(1),
  karaoke: z.array(z.string()).default([]),
});
/** Null when it cannot be read: never guess a final score. A score a later version added counts 0. */
export function parseSnapshot(value: unknown): ScoreSnapshot | null {
  const read = snapshotSchema.safeParse(value);
  return read.success ? { karaoke: read.data.karaoke, groups: read.data.groups.map(group => ({ ...group, scores: { ...EMPTY_SCORES, ...group.scores } })) } : null;
}

/* ── Karaoke Top 3 ────────────────────────────────────────────────────────────────────────────── */

export type KaraokeTopRow = { id: string; number: number; name: string; points: number };
/** The best scored kelompok, highest first; `tie` when the last one in has the same points as the first one out. */
export function karaokeTop(groups: readonly { id: string; number: number; name: string }[], points: ReadonlyMap<string, number>): { top: KaraokeTopRow[]; tie: boolean } {
  const scored = groups.flatMap(({ id, number, name }) => (points.has(id) ? [{ id, number, name, points: points.get(id)! }] : []))
    .sort((a, b) => b.points - a.points || a.number - b.number);
  return { top: scored.slice(0, KARAOKE_TOP), tie: scored.length > KARAOKE_TOP && scored[KARAOKE_TOP - 1].points === scored[KARAOKE_TOP].points };
}

/* ── Admin ────────────────────────────────────────────────────────────────────────────────────── */

export type AwardAdminData = {
  /** False before migration 202612270010. */
  migrated: boolean;
  lockedAt: string | null;
  lockedBy: string | null;
  /** The locked scores, or the running ones; `now`: the running total where it differs from the locked one. */
  rows: (AwardRow & { now?: number })[];
  /** Still waiting for a decision, which a lock would leave out; null when it could not be read. */
  waiting: { misi: number; bingo: number; wahana: number } | null;
  /** A kelompok is being scored in Karaoke right now. */
  karaokeOpen: boolean;
  karaoke: KaraokeTopRow[];
  karaokeTie: boolean;
  /** Performances scored of all in the schedule. */
  karaokeScored: { done: number; total: number };
  scene: string;
  /** The big screen's address; null while the server has no secret. */
  path: string | null;
};

export const awardActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("kunci") }).strict(),
  z.object({ action: z.literal("buka") }).strict(),
  z.object({ action: z.literal("layar"), scene: z.string().max(64).refine(text => sceneText(parseScene(text)) === text, "Tampilan layar tidak dikenali.") }).strict(),
]);
export type AwardAction = z.infer<typeof awardActionSchema>;

/* ── The big screen ───────────────────────────────────────────────────────────────────────────── */

type AwardTeam = { number: number; name: string };
export type AwardScreenScene =
  | { kind: "kosong" }
  | { kind: "karaoke"; teams: AwardTeam[] }
  | { kind: "tampil"; team: AwardTeam }
  /** `rows`: only the revealed ones, best first; `count`: every kelompok in the ranking. */
  | { kind: "peringkat"; rows: Omit<AwardRow, "id">[]; count: number }
  | { kind: "final"; rows: Omit<AwardRow, "id">[] };

const bare = ({ position, rank, number, name, total }: AwardRow) => ({ position, rank, number, name, total });
/** What the screen gets for a scene: nothing it does not show. `rows` null: the scores are not locked. */
export function screenScene(scene: AwardScene, from: { rows: AwardRow[] | null; groups: readonly { id: string; number: number; name: string }[]; top: readonly string[] }): AwardScreenScene {
  const team = (id: string) => { const group = from.groups.find(item => item.id === id); return group ? [{ number: group.number, name: group.name }] : []; };
  if (scene.kind === "karaoke") {
    const teams = from.top.flatMap(team).sort((a, b) => a.number - b.number);
    return teams.length ? { kind: "karaoke", teams } : { kind: "kosong" };
  }
  if (scene.kind === "tampil") { const [found] = team(scene.groupId); return found ? { kind: "tampil", team: found } : { kind: "kosong" }; }
  if (!tellsRanking(scene) || !from.rows?.length) return { kind: "kosong" };
  if (scene.kind === "peringkat") return { kind: "peringkat", rows: from.rows.filter(row => row.position >= scene.position).map(bare), count: from.rows.length };
  return { kind: "final", rows: from.rows.map(bare) };
}
