import "server-only";
import {
  activeTurn,
  applyKaraokeStep,
  countedGroup,
  criteriaOf,
  EMPTY_COUNTS,
  hideOrder,
  inOrder,
  isScoredRound,
  KARAOKE_CRITERIA,
  KARAOKE_JURY_MIGRATION,
  KARAOKE_SCREEN_MODES,
  KARAOKE_SECOND_MIGRATION,
  karaokeBodWeight,
  karaokeCriteriaView,
  karaokeMarksOf,
  karaokePoints,
  KaraokeRefusal,
  karaokeVoteRefusal,
  karaokeVoteScores,
  orderState,
  parseKaraokeCriteria,
  PODIUM_PHONE_MS,
  PODIUM_SCREEN_LATE_MS,
  podiumOf,
  podiumProblem,
  podiumRanking,
  sampleKaraokeView,
  secondTurnId,
  turnsOf,
  UNSET_GROUP,
  wheelOrder,
  withRounds,
  type KaraokeControlInput,
  type KaraokeCounts,
  type KaraokeCriteria,
  type KaraokeGroup,
  type KaraokeLive,
  type KaraokeRow,
  type KaraokeScreenMode,
  type KaraokeTurn,
  type KaraokeView,
  type KaraokeVoteInput,
  type KaraokeVoteRow,
  type Podium,
  type RankedGroup,
} from "@/lib/main-wam/karaoke";
import type { MwGroup } from "@/lib/main-wam/types";
import { ServiceError } from "../config";
import { createPrivilegedClient } from "../supabase/admin";
import type { MainWamContext } from "./gate";
import { demoOn } from "./demo";
import { mwFail, mwMissing, type DbError } from "./errors";
import { readNewColumns } from "./kolom-baru";
import { readAllPages } from "../postgrest";
import { sharedRead } from "../shared-read";
import { listGroupsReal } from "./read";

/*
 * Karaoke Night on the server (migration 202612190003). Readers never throw for a table that is not
 * there yet (an empty view, migrated false); writers answer 503 then. Mode demo with nothing saved
 * gives the sample (src/lib/main-wam/karaoke.ts), and writes in Mode demo are refused by the gate.
 * The live row mw_karaoke_state (id 1) is made by the first step when Admin has not saved it yet;
 * a step writes only its own columns, so Admin's "Ikut klasemen", BOD weight and criteria stay.
 *
 * A row is one performance: its kelompok is group_a_id, group_b_id stays empty, voting_team "a" means
 * the scoring is open. Rows saved as pairs before 26 Dec 2026 are read as two performances (turnsOf)
 * and get a row each at the panitia's or Admin's first step (splitKaraokePairs). screen_mode "tampil"
 * is saved as "vs", the word the table's check allows.
 */

const MIGRATION = "202612190003_main_wam_games.sql";
const db = () => createPrivilegedClient();
type Row = Record<string, unknown>;
const str = (value: unknown) => (typeof value === "string" ? value : "");
const DEFAULT_LIVE: KaraokeLive = { screenMode: "tim", activeId: null, voting: false };

/** The saved rows as they are, pairs included. */
export const karaokeRowOf = (row: Row): KaraokeRow => {
  const status = str(row.status);
  return { id: str(row.id), groupAId: str(row.group_a_id) || null, groupBId: str(row.group_b_id) || null, time: str(row.scheduled_time), status: status === "berlangsung" || status === "selesai" ? status : "menunggu" };
};
const readRows = () => db().from("mw_karaoke_battles").select("id,sort,group_a_id,group_b_id,scheduled_time,status").order("sort").limit(200);

/**
 * The podium as it is kept (pw_settings, no table of its own): the ranking of the moment it opened, how many places are
 * told, and how many the phones had at that press (`before`). A phone is never ahead of the stage screen (owner, 29 Dec
 * 2026): it gets a place only a moment after the screen itself has read that press (PODIUM_TV_KEY), however long that takes.
 */
const PODIUM_KEY = "mwk_podium";
/** The last press of the podium a stage screen has read, and when. */
const PODIUM_TV_KEY = "mwk_podium_tv";
/** When the podium was told to the end. Until then the room's Klasemen leaves the points of Karaoke out (karaokeAnnounced). */
const PODIUM_DONE_KEY = "mwk_podium_selesai";
const PODIUM_KEYS = [PODIUM_KEY, PODIUM_TV_KEY];
type SavedPodium = { ranking: RankedGroup[]; opened: number; before: number; at: string; /** When a stage screen read this press; null: none has. */ seenAt: string | null };
async function readPodium(): Promise<SavedPodium | null> {
  const { data, error } = await db().from("pw_settings").select("key,value").in("key", PODIUM_KEYS);
  const saved = new Map((error ? [] : ((data ?? []) as Row[])).map(row => [str(row.key), row.value]));
  const value = saved.get(PODIUM_KEY) as Partial<SavedPodium> | null | undefined;
  const tv = saved.get(PODIUM_TV_KEY) as { press?: unknown; at?: unknown } | null | undefined;
  if (!value || !Array.isArray(value.ranking) || typeof value.opened !== "number") return null;
  return { ranking: value.ranking.map(row => ({ id: str(row?.id), rank: Number(row?.rank) || 0, percent: typeof row?.percent === "number" ? row.percent : null })), opened: value.opened, before: Number(value.before) || 0, at: str(value.at), seenAt: tv && str(tv.press) === str(value.at) ? str(tv.at) : null };
}

type Base = { podium: SavedPodium | null; migrated: boolean; turns: KaraokeTurn[]; live: KaraokeLive; bodWeight: number | null; criteria: KaraokeCriteria; shuffledAt: string | null; groups: MwGroup[] };

type StateRead = { data: Row | null; error: DbError | null; fresh: boolean };
/** Admin's settings on the live row, with the criteria once migration 202612260021 has run (`fresh`) and the second round's switch once 202612280090 has. */
export async function readKaraokeState(columns: string): Promise<StateRead> {
  const read = (all: string) => db().from("mw_karaoke_state").select(all).eq("id", 1).maybeSingle();
  const full = await readNewColumns(read, `${columns},criteria`, "second_scored") as unknown as StateRead;
  return full.error ? await readNewColumns(read, columns, "criteria") as unknown as StateRead : { ...full, fresh: true };
}

/** Every vote that counts, for the points, with the round it was given in: those of a second round only while its switch is on. */
export async function readKaraokeVotes() {
  const [votes, rowsR, state] = await Promise.all([readVotes(), readRows(), readKaraokeState("id")]);
  if (votes.error) return votes;
  const rounds = new Map(withRounds(inOrder(turnsOf(((rowsR.data ?? []) as Row[]).map(karaokeRowOf)))).map(turn => [turn.id, turn.round]));
  const data = (votes.data ?? []).map(vote => ({ ...vote, round: rounds.get(vote.battle_id) ?? 1 }));
  return { ...votes, data: data.filter(vote => isScoredRound(vote.round, state.data?.second_scored === true)) };
}

/** Every vote, with the fourth score once migration 202612280060 has run. */
const readVotes = () =>
  readNewColumns(all => readAllPages<KaraokeVoteRow>((from, to) => db().from("mw_karaoke_votes").select(all).order("id").range(from, to) as never), "battle_id,team_group_id,is_bod,vocal,stage,teamwork", "creativity");

async function readBase(): Promise<Base> {
  const groupsRead = listGroupsReal().catch(() => ({ data: [] as MwGroup[], migrated: false }));
  const [rowsR, stateR, groupsR, podium] = await Promise.all([
    readRows(),
    readKaraokeState("screen_mode,active_battle_id,voting_team,bod_weight_pct,shuffled_at"),
    groupsRead,
    readPodium(),
  ]);
  const groups = groupsR.data;
  if (rowsR.error) {
    if (mwMissing(rowsR.error as DbError)) return { podium: null, migrated: false, turns: [], live: DEFAULT_LIVE, bodWeight: karaokeBodWeight(undefined), criteria: KARAOKE_CRITERIA, shuffledAt: null, groups };
    mwFail(rowsR.error as DbError, MIGRATION);
  }
  const state = stateR.error ? null : stateR.data;
  const activeId = str(state?.active_battle_id) || null;
  const second = str(state?.voting_team) === "b" ? activeId : null;
  const turns = inOrder(turnsOf(((rowsR.data ?? []) as Row[]).map(karaokeRowOf), second)).map((turn): KaraokeTurn => ({ ...turn, group: groups.find(g => g.id === turn.groupId)?.name ?? UNSET_GROUP }));
  const mode = state?.screen_mode === "vs" ? "tampil" : (str(state?.screen_mode) as KaraokeScreenMode);
  const live: KaraokeLive = {
    screenMode: KARAOKE_SCREEN_MODES.includes(mode) ? mode : "tim",
    activeId: second ? secondTurnId(second) : activeId,
    voting: !!str(state?.voting_team),
    secondScored: state?.second_scored === true,
  };
  // A performance added or opened again takes the podium away.
  return { podium: podium && !podiumProblem({ turns, live }) ? podium : null, migrated: true, turns, live, bodWeight: karaokeBodWeight(state?.bod_weight_pct), criteria: parseKaraokeCriteria(state?.criteria), shuffledAt: str(state?.shuffled_at) || null, groups };
}

const groupList = (groups: MwGroup[]): KaraokeGroup[] => groups.map(g => ({ id: g.id, name: g.name, number: g.number }));
const roundOf = (base: Base, turn: { id: string } | null) => withRounds(base.turns).find(t => t.id === turn?.id)?.round ?? 1;
const orderOf = (base: Base) => orderState(base.shuffledAt, Date.now(), wheelOrder(base.turns).length);
/** The state as the room may know it: until the wheel has told the order nobody waiting has a kelompok. While it turns only the stage screen has them, to stop at (`phone`: not it). */
function roomOf(base: Base, phone: boolean): Omit<Base, "turns"> & { turns: (KaraokeTurn & { round: number })[] } {
  const order = orderOf(base);
  return { ...base, turns: order === "tertutup" || (phone && order === "roda") ? hideOrder(base.turns) : withRounds(base.turns) };
}
/** How many places a phone may tell: the last press only a moment after a stage screen has read it. */
const phoneOpened = ({ opened, before, seenAt }: SavedPodium) => (seenAt && Date.now() - Date.parse(seenAt) >= PODIUM_PHONE_MS ? opened : Math.min(before, opened));
/** The places of the podium already told, on the stage screen or on a phone. */
function podiumFor({ podium, groups }: Base, phone: boolean): Podium | null {
  if (!podium) return null;
  return phone ? podiumOf(podium.ranking, phoneOpened(podium), groups) : { ...podiumOf(podium.ranking, podium.opened, groups), at: podium.at };
}

/** What the performance now on the screens is judged on. */
const criteriaNow = (base: Base) => criteriaOf(base.criteria, roundOf(base, activeTurn(base.turns, base.live)));
const groupOfPerson = (groups: MwGroup[], employeeId: string) => groups.find(g => g.members.some(m => m.employeeId === employeeId)) ?? null;

/**
 * Votes in for the performance now (or just) scored, and who may vote. A BOD counts only as jury, never as
 * audience, and nobody of the kelompok on stage: it does not score itself (owner, 28 Dec 2026).
 */
async function countsFor(base: Base): Promise<KaraokeCounts> {
  const turn = activeTurn(base.turns, base.live);
  const performer = countedGroup(turn);
  const [votesR, bodR] = await Promise.all([
    turn && performer ? db().from("mw_karaoke_votes").select("is_bod").eq("battle_id", turn.id).eq("team_group_id", performer).limit(1000) : Promise.resolve({ data: [], error: null }),
    db().from("pw_roles").select("employee_id").eq("role", "bod").limit(100),
  ]);
  const votes = votesR.error ? [] : ((votesR.data ?? []) as Row[]);
  const bod = votes.filter(v => v.is_bod === true).length;
  const jury = new Set(bodR.error ? [] : ((bodR.data ?? []) as Row[]).map(r => String(r.employee_id)));
  const performers = new Set(base.groups.find(g => g.id === turn?.groupId)?.members.map(m => m.employeeId));
  const audienceTotal = base.groups.flatMap(g => g.members).filter(m => !performers.has(m.employeeId) && !jury.has(m.employeeId)).length;
  return { audience: votes.length - bod, audienceTotal, bod, bodTotal: [...jury].filter(id => !performers.has(id)).length };
}

/** What every phone asks for each few seconds while Karaoke runs, one read for all of them on this server (shared-read.ts), as the stage screen's (layar.ts). */
const PHONE_SHARE_MS = 1_000;
const sharedForPhones = sharedRead(readForPhones, PHONE_SHARE_MS);
async function readForPhones(): Promise<{ saved: Base; counts: KaraokeCounts }> {
  const saved = await readBase();
  return { saved, counts: saved.migrated ? await countsFor(roomOf(saved, true)) : EMPTY_COUNTS };
}

/** The participant's view: the performances, the live state, the counts and what I gave the kelompok on stage. `now`: read for me alone, right after I scored. */
export async function karaokeView(context: MainWamContext, { now = false } = {}): Promise<KaraokeView> {
  const { viewer } = context;
  const isBod = viewer.roles.includes("bod");
  const { saved, counts } = await (now ? readForPhones() : sharedForPhones());
  const base = roomOf(saved, true);
  if (!base.turns.length && (await demoOn())) return sampleKaraokeView({ groupName: viewer.group?.name ?? "OPUS", isBod });
  const mineGroup = groupOfPerson(base.groups, viewer.id);
  const turn = base.live.voting ? activeTurn(base.turns, base.live) : null;
  const mineR = await (
    turn?.groupId ? readNewColumns(all => db().from("mw_karaoke_votes").select(all).eq("battle_id", turn.id).eq("team_group_id", turn.groupId!).eq("voter_id", viewer.id).maybeSingle(), "is_bod,vocal,stage,teamwork", "creativity") : Promise.resolve({ data: null, error: null })
  );
  const row = mineR.error ? null : (mineR.data as unknown as Row | null);
  const mine = row ? karaokeMarksOf(row, isBod, criteriaNow(base).list) : null;
  return {
    demo: false, migrated: base.migrated, turns: base.turns, live: base.live, counts, groups: groupList(base.groups), bodWeight: base.bodWeight, criteria: karaokeCriteriaView(criteriaNow(base)),
    order: orderOf(saved), podium: podiumFor(base, true),
    me: { groupId: mineGroup?.id ?? null, groupName: mineGroup?.name ?? viewer.group?.name ?? "", isBod, mine },
  };
}

/**
 * My score for the kelompok on stage, criterion by criterion: refused for my own kelompok, outside a kelompok unless BOD,
 * and when that performance's vote is not open. One row per person per performance (unique in the
 * table): sending again replaces it. A BOD's row is marked is_bod, the jury score.
 */
export async function voteKaraoke(context: MainWamContext, input: KaraokeVoteInput): Promise<KaraokeView> {
  const base = await readBase();
  if (!base.migrated) throw new ServiceError(503, "Fitur ini menunggu pembaruan sistem. Hubungi tim CoE.");
  const turn = base.turns.find(t => t.id === input.turnId) ?? null;
  const isBod = context.viewer.roles.includes("bod");
  const voterGroup = groupOfPerson(base.groups, context.viewer.id);
  const refusal = karaokeVoteRefusal({ turn, live: base.live, voter: { groupId: voterGroup?.id ?? null, isBod } });
  if (refusal) throw new ServiceError(409, refusal);
  const scores = karaokeVoteScores(input, criteriaOf(base.criteria, roundOf(base, turn)).list);
  if (!scores) throw new ServiceError(422, "Isi nilai setiap kriteria.");
  const { error } = await db().from("mw_karaoke_votes").upsert({
    battle_id: turn!.id,
    team_group_id: turn!.groupId,
    voter_id: context.viewer.id,
    is_bod: isBod,
    ...scores,
    updated_at: new Date().toISOString(),
  }, { onConflict: "battle_id,team_group_id,voter_id" });
  if (error) mwFail(error as DbError, KARAOKE_JURY_MIGRATION);
  return karaokeView(context, { now: true });
}

/** What the stage screen (or `phone`: the participants' live page) reads. */
export async function karaokeStage(phone: boolean) {
  const saved = await readBase();
  const base = roomOf(saved, phone);
  const demo = !base.turns.length && (await demoOn());
  const order = orderOf(saved);
  return {
    demo, order, turns: base.turns, live: base.live, groups: base.groups, shuffledAt: order === "roda" ? saved.shuffledAt : null, podium: podiumFor(base, phone),
    counts: base.migrated ? await countsFor(base) : EMPTY_COUNTS,
    criteria: [1, 2].map(round => karaokeCriteriaView(criteriaOf(base.criteria, round))),
  };
}

/** The points of every kelompok for Karaoke, whether or not they count in the Klasemen: the podium and the Top 3 of Award Night. */
export async function karaokeResultPoints(): Promise<{ error: DbError | null; points: Map<string, number> }> {
  const [votes, state] = await Promise.all([readKaraokeVotes(), readKaraokeState("bod_weight_pct")]);
  return { error: (votes.error ?? state.error) as DbError | null, points: karaokePoints(votes.data ?? [], { includeStandings: true, bodWeight: karaokeBodWeight(state.data?.bod_weight_pct), criteria: parseKaraokeCriteria(state.data?.criteria) }) };
}

async function saveSetting(key: string, value: Record<string, unknown>): Promise<void> {
  const { error } = await db().from("pw_settings").upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) mwFail(error as DbError);
}
async function removeSettings(keys: string[]): Promise<void> {
  const { error } = await db().from("pw_settings").delete().in("key", keys);
  if (error) mwFail(error as DbError);
}

/** Shows this many places of the podium; null puts it away. The ranking is made when it opens and stays. */
async function savePodium(base: Base, opened: number | null): Promise<void> {
  const { podium } = base;
  if (opened === null) {
    // Put away after the winner: also an evening without a stage screen gets its points in the Klasemen.
    if (podium && podium.opened >= podium.ranking.length) await saveSetting(PODIUM_DONE_KEY, { at: new Date().toISOString() });
    return removeSettings(PODIUM_KEYS);
  }
  let ranking = base.podium?.ranking;
  if (!ranking) {
    const { error, points } = await karaokeResultPoints();
    if (error) mwFail(error, MIGRATION);
    if (!points.size) throw new ServiceError(409, "Belum ada nilai yang tersimpan, jadi podium belum bisa dibuka.");
    const sang = new Set(base.turns.map(turn => turn.groupId));
    ranking = podiumRanking(base.groups.filter(group => sang.has(group.id)), points);
  }
  await saveSetting(PODIUM_KEY, { ranking, opened: Math.min(opened, ranking.length + 1), before: podium ? phoneOpened(podium) : 0, at: new Date().toISOString() });
}

/** A stage screen has read this press of the podium: from here the phones may follow, and with the winner on it Karaoke's points too. The first reading counts. */
export async function noteStagePodium({ at: press, opened, count }: Pick<Podium, "at" | "opened" | "count">): Promise<void> {
  if (!press) return;
  const { data, error } = await db().from("pw_settings").select("key,value").in("key", [PODIUM_TV_KEY, PODIUM_DONE_KEY]);
  if (error) return;
  const saved = new Map(((data ?? []) as Row[]).map(row => [str(row.key), row.value as Row | null]));
  const at = new Date().toISOString();
  if (count > 0 && opened >= count && !saved.has(PODIUM_DONE_KEY)) await saveSetting(PODIUM_DONE_KEY, { at });
  if (str(saved.get(PODIUM_TV_KEY)?.press) !== press) await saveSetting(PODIUM_TV_KEY, { press, at });
}

/** The podium was told to the winner, so the points of Karaoke may show outside the panitia. */
export async function karaokeAnnounced(): Promise<boolean> {
  const { data, error } = await db().from("pw_settings").select("value").eq("key", PODIUM_DONE_KEY).maybeSingle();
  const value = (error ? null : (data as Row | null)?.value) as { at?: unknown } | null | undefined;
  return Date.now() - Date.parse(str(value?.at)) >= PODIUM_PHONE_MS;
}

/** How many scores are saved, for whichever kelompok. */
async function savedVotes(): Promise<number> {
  const { count, error } = await db().from("mw_karaoke_votes").select("id", { count: "exact", head: true });
  return error ? 0 : count ?? 0;
}

/** `testing`: WAM 2026 is in mode uji, so everything may be put back to the start. */
type ControlOptions = { testing?: boolean };
/** The panitia's view: the same, without "me". `shuffledAt` is when the wheel was started. */
export async function karaokeControlView({ testing = false }: ControlOptions = {}): Promise<KaraokeView> {
  const base = await readBase();
  if (!base.turns.length && (await demoOn())) return sampleKaraokeView();
  const [counts, votes] = base.migrated ? await Promise.all([countsFor(base), savedVotes()]) : [EMPTY_COUNTS, 0];
  return {
    demo: false, migrated: base.migrated, turns: base.turns, live: base.live, order: orderOf(base), counts, groups: groupList(base.groups), bodWeight: base.bodWeight,
    podium: base.podium && { ...podiumOf(base.podium.ranking, base.podium.opened, base.groups, true), screenLate: !base.podium.seenAt && Date.now() - Date.parse(base.podium.at) > PODIUM_SCREEN_LATE_MS },
    criteria: karaokeCriteriaView(criteriaNow(base)), secondCriteria: karaokeCriteriaView(criteriaOf(base.criteria, 2)),
    shuffledAt: base.shuffledAt, shuffledAgo: base.shuffledAt ? Date.now() - Date.parse(base.shuffledAt) : null, canReset: testing && base.migrated, savedVotes: votes,
  };
}

const check = (result: { error: unknown }) => { if (result.error) mwFail(result.error as DbError, MIGRATION); };
const valuesOf = (turn: Pick<KaraokeTurn, "groupId" | "time" | "status">) => ({ group_a_id: turn.groupId, group_b_id: null, scheduled_time: turn.time, status: turn.status });

/** `id`: the one a step already gave it, so the live row can point at it. */
async function insertTurn(turn: Pick<KaraokeTurn, "groupId" | "time" | "status">, sort: number, id?: string): Promise<string> {
  const { data, error } = await db().from("mw_karaoke_battles").insert({ ...(id ? { id } : {}), ...valuesOf(turn), sort }).select("id").single();
  if (error) mwFail(error as DbError, MIGRATION);
  return str((data as Row | null)?.id);
}

/**
 * Gives every performance of a saved pair its own row, before a step or a change in Admin; answers the
 * new id of each second performance. Clearing group_b_id is the claim: when two panitia step at the
 * same moment only one clears it, the other is asked to try again, so no kelompok is added twice.
 */
export async function splitKaraokePairs(): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  const rowsR = await readRows();
  if (rowsR.error) return ids;
  const rows = ((rowsR.data ?? []) as Row[]).map(karaokeRowOf);
  const pairs = rows.filter(row => row.groupBId);
  if (!pairs.length) return ids;
  const turns = turnsOf(rows);
  let sort = Math.max(...((rowsR.data ?? []) as Row[]).map(row => Number(row.sort) || 0));
  for (const row of pairs) {
    const claimed = await db().from("mw_karaoke_battles").update({ group_b_id: null }).eq("id", row.id).eq("group_b_id", row.groupBId!).select("id");
    check(claimed);
    if (!(claimed.data ?? []).length) throw new ServiceError(409, "Jadwal baru saja diubah panitia lain. Coba lagi.");
    const second = turns.find(turn => turn.id === secondTurnId(row.id))!;
    ids.set(second.id, await insertTurn(second, ++sort));
  }
  return ids;
}

/** One step of the panitia, applied to what is saved: the changed performances, then the live row. */
export async function controlKaraoke(input: KaraokeControlInput, { testing = false }: ControlOptions = {}): Promise<KaraokeView> {
  if (input.action === "reset" && !testing) throw new ServiceError(409, "Reset hanya bisa selama WAM 2026 dalam mode uji.");
  const split = await splitKaraokePairs();
  const base = await readBase();
  if (!base.migrated) throw new ServiceError(503, "Fitur ini menunggu pembaruan sistem. Hubungi tim CoE.");
  const step = "id" in input && input.id ? { ...input, id: split.get(input.id) ?? input.id } : input;
  // Nothing moves under the wheel, and two panitia pressing at the same moment start it once.
  const order = orderOf(base);
  if (order === "roda" && input.action !== "reset" && input.action !== "screen") throw new ServiceError(409, "Roda masih berputar. Tunggu sampai berhenti.");
  if (order === "tertutup" && base.turns.length && (input.action === "next" || input.action === "vote_open")) throw new ServiceError(409, "Putar roda dulu, supaya semua orang tahu urutannya.");
  // A performance somebody scored keeps its kelompok.
  const counts = input.action === "next" ? await countsFor(base) : EMPTY_COUNTS;
  const voted = counts.audience + counts.bod > 0;
  let next: { turns: KaraokeTurn[]; live: KaraokeLive };
  try {
    next = applyKaraokeStep({ turns: base.turns, live: base.live }, step, { groups: groupList(base.groups), voted, told: order === "terbuka" && base.turns.length > 0, newId: () => crypto.randomUUID() });
  } catch (error) {
    if (error instanceof KaraokeRefusal) throw new ServiceError(409, error.message);
    throw error;
  }

  if (input.action === "podium") {
    await savePodium(base, input.opened);
    return karaokeControlView({ testing });
  }
  // Any other step is about the performances again, and new scores wait for a new podium.
  if (base.podium) await savePodium(base, null);
  if (input.action === "vote_open" || input.action === "reset") await removeSettings([PODIUM_DONE_KEY]);

  const switched = next.live.secondScored !== base.live.secondScored;
  const saveLive = async (activeId: string | null) => {
    const saved = await db().from("mw_karaoke_state").upsert({
      id: 1,
      screen_mode: next.live.screenMode === "tampil" ? "vs" : next.live.screenMode,
      active_battle_id: activeId,
      voting_team: next.live.voting ? "a" : null,
      ...(input.action === "spin" ? { shuffled_at: new Date().toISOString() } : input.action === "reset" || input.action === "shuffle" ? { shuffled_at: null } : {}),
      ...(switched ? { second_scored: next.live.secondScored === true } : {}),
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
    if (saved.error) mwFail(saved.error as DbError, switched ? KARAOKE_SECOND_MIGRATION : MIGRATION);
  };

  // The scoring closes before the scores go, so none comes in behind them.
  if (input.action === "reset") {
    await saveLive(null);
    if (base.turns.length) check(await db().from("mw_karaoke_votes").delete().in("battle_id", base.turns.map(t => t.id)));
  }

  const before = new Map(base.turns.map(t => [t.id, t]));
  const kept = new Set(next.turns.map(t => t.id));
  for (const old of base.turns) if (!kept.has(old.id)) check(await db().from("mw_karaoke_battles").delete().eq("id", old.id));
  for (const turn of next.turns) if (!before.has(turn.id)) await insertTurn(turn, turn.order, turn.id);
  const { activeId } = next.live;
  for (const turn of next.turns) {
    const old = before.get(turn.id);
    if (old && (old.groupId !== turn.groupId || old.time !== turn.time || old.status !== turn.status)) check(await db().from("mw_karaoke_battles").update(valuesOf(turn)).eq("id", turn.id));
  }

  const changed = switched || input.action === "spin" || activeId !== base.live.activeId || next.live.screenMode !== base.live.screenMode || next.live.voting !== base.live.voting;
  if (changed && input.action !== "reset") await saveLive(activeId);
  return karaokeControlView({ testing });
}
