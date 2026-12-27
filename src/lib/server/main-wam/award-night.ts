import "server-only";
import {
  awardRows, karaokeTop, sceneText, screenScene, snapshotOf, tellsRanking, parseScene,
  type AwardAction, type AwardAdminData, type AwardScene,
} from "@/lib/main-wam/award-night";
import { karaokeBodWeight, karaokePoints, parseKaraokeCriteria, type KaraokeVoteRow } from "@/lib/main-wam/karaoke";
import { noScoresYet, standingTotal } from "@/lib/main-wam/klasemen";
import type { AwardLayar } from "@/lib/main-wam/layar";
import { REVIEW_STATUSES } from "@/lib/main-wam/misi/verify";
import { ServiceError } from "../config";
import { readAllPages } from "../postgrest";
import { adminActor, adminFail, adminWaiting, db } from "./admin/common";
import type { DbError } from "./errors";
import { karaokeControlView, readKaraokeState } from "./karaoke";
import { liveStandings } from "./klasemen";
import { awardState, type AwardState } from "./kunci-skor";
import { listGroupsReal } from "./read";

/*
 * Award Night on the server: Admin's lock of the scores and what the big screen shows (shapes and rules:
 * src/lib/main-wam/award-night.ts). The lock keeps every kelompok's points and the Karaoke Top 3 of that moment.
 */

/** The Karaoke result, whether or not it counts in the Klasemen. */
async function karaokeResult(groups: readonly { id: string; number: number; name: string }[]) {
  const [votes, state] = await Promise.all([
    readAllPages<KaraokeVoteRow>((from, to) => db().from("mw_karaoke_votes").select("battle_id,team_group_id,is_bod,vocal,stage,teamwork").order("id").range(from, to)),
    readKaraokeState("bod_weight_pct"),
  ]);
  const error = votes.error ?? state.error;
  if (error) adminFail(error as DbError);
  return karaokeTop(groups, karaokePoints(votes.data ?? [], { includeStandings: true, bodWeight: karaokeBodWeight(state.data?.bod_weight_pct), criteria: parseKaraokeCriteria(state.data?.criteria) }));
}

/** Photos nobody decided on yet. */
async function waiting(): Promise<AwardAdminData["waiting"]> {
  const count = async (table: string, statuses: readonly string[]) => {
    const { count: rows, error } = await db().from(table).select("id", { count: "exact", head: true }).in("status", [...statuses]);
    if (error) throw error;
    return rows ?? 0;
  };
  try {
    const [misi, bingo, wahana] = await Promise.all([count("mw_mission_completions", REVIEW_STATUSES), count("mw_bingo_submissions", ["ditinjau"]), count("mw_wahana_submissions", ["ditinjau"])]);
    return { misi, bingo, wahana };
  } catch { return null; }
}

/** What Admin's card shows; `path`: the big screen's address. */
export async function loadAward(path: string | null): Promise<AwardAdminData> {
  const state = await awardState();
  const [live, queue, stage, { data: groups }] = await Promise.all([liveStandings(), waiting(), karaokeControlView(), listGroupsReal()]);
  const { top, tie } = await karaokeResult(groups);
  const now = new Map(live.map(group => [group.id, standingTotal(group)]));
  const locked = state.lock?.snapshot;
  const rows = awardRows(locked ? locked.groups.map(group => ({ ...group, members: [] })) : live)
    .map(row => { const running = now.get(row.id); return locked && running !== undefined && running !== row.total ? { ...row, now: running } : row; });
  // Once locked, the three are the ones kept with the lock.
  const kept = locked ? locked.karaoke.flatMap(id => { const group = locked.groups.find(item => item.id === id); return group ? [{ id, number: group.number, name: group.name, points: top.find(item => item.id === id)?.points ?? group.scores.karaoke }] : []; }) : null;
  return {
    migrated: state.migrated, lockedAt: state.lock?.at ?? null, lockedBy: state.lock?.by ?? null, rows, waiting: queue, karaokeOpen: stage.live.voting,
    karaoke: kept ?? top, karaokeTie: !kept && tie, karaokeScored: { done: stage.turns.filter(turn => turn.status === "selesai").length, total: stage.turns.length },
    scene: sceneText(shownScene(state)), path,
  };
}

/** The scene on the screen: a ranking without the lock is never shown. */
const shownScene = (state: AwardState): AwardScene => (!state.lock && tellsRanking(state.scene) ? { kind: "kosong" } : state.scene);

const LOCKED_ALREADY = "Skor sudah dikunci admin lain. Muat ulang halaman.";

async function lockScores(): Promise<void> {
  const [standings, { name }, { data: groups }] = await Promise.all([liveStandings(), adminActor(), listGroupsReal()]);
  if (!standings.length || noScoresYet(standings)) throw new ServiceError(409, "Belum ada poin yang bisa dikunci.");
  const { top } = await karaokeResult(groups);
  const row = await db().from("mw_award_night_state").upsert({ id: 1 }, { onConflict: "id", ignoreDuplicates: true });
  if (row.error) adminFail(row.error);
  const { data, error } = await db().from("mw_award_night_state")
    .update({ scores_locked_at: new Date().toISOString(), scores_locked_by: name, scores_snapshot: snapshotOf(standings, top) })
    .eq("id", 1).is("scores_locked_at", null).select("id");
  if (error) adminFail(error);
  if (!(data ?? []).length) throw new ServiceError(409, LOCKED_ALREADY);
}

async function setScene(state: AwardState, scene: AwardScene): Promise<void> {
  if (tellsRanking(scene) && !state.lock) throw new ServiceError(409, "Kunci skor dulu sebelum menampilkan peringkat.");
  if (scene.kind === "peringkat" && scene.position > (state.lock?.snapshot.groups.length ?? 0)) throw new ServiceError(422, "Tampilan layar tidak dikenali.");
  if (scene.kind === "karaoke" || scene.kind === "tampil") {
    const top = await topIds(state);
    if (!top.length) throw new ServiceError(409, "Belum ada nilai Karaoke Battle, jadi Top 3 belum bisa ditampilkan.");
    if (scene.kind === "tampil" && !top.includes(scene.groupId)) throw new ServiceError(409, "Kelompok ini tidak ada di Top 3 Karaoke Battle. Muat ulang halaman.");
  }
  const { error } = await db().from("mw_award_night_state").upsert({ id: 1, screen: sceneText(scene) }, { onConflict: "id" });
  if (error) adminFail(error);
}

export async function saveAward(input: AwardAction): Promise<void> {
  const state = await awardState();
  if (!state.migrated) throw adminWaiting();
  if (input.action === "layar") return setScene(state, parseScene(input.scene));
  if (input.action === "kunci") { if (state.lock) throw new ServiceError(409, LOCKED_ALREADY); return lockScores(); }
  // Opening the lock also takes a ranking off the screen.
  const { error } = await db().from("mw_award_night_state")
    .update({ scores_locked_at: null, scores_locked_by: null, scores_snapshot: null, ...(tellsRanking(state.scene) ? { screen: "kosong" } : {}) }).eq("id", 1);
  if (error) adminFail(error);
}

const topIds = async (state: AwardState): Promise<string[]> =>
  state.lock?.snapshot.karaoke ?? (await karaokeResult((await listGroupsReal()).data)).top.map(item => item.id);

/** The big screen, read anew every time so a press in Admin is on it at the next look. */
export async function awardLayar(now = new Date()): Promise<AwardLayar> {
  const state = await awardState();
  const scene = shownScene(state);
  const base = { game: "award-night", now: now.toISOString(), sample: false } as const;
  if (scene.kind === "kosong") return { ...base, scene };
  const groups = state.lock?.snapshot.groups ?? (await listGroupsReal()).data;
  const rows = state.lock ? awardRows(state.lock.snapshot.groups.map(group => ({ ...group, members: [] }))) : null;
  return { ...base, scene: screenScene(scene, { rows, groups, top: scene.kind === "karaoke" ? await topIds(state) : [] }) };
}
