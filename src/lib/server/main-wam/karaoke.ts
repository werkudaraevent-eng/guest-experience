import "server-only";
import {
  activeTurn,
  applyKaraokeStep,
  countedGroup,
  criteriaOf,
  EMPTY_COUNTS,
  inOrder,
  isOrderLocked,
  isScoredRound,
  justShuffled,
  KARAOKE_CRITERIA,
  KARAOKE_JURY_MIGRATION,
  KARAOKE_SCREEN_MODES,
  KARAOKE_SECOND_MIGRATION,
  karaokeBodWeight,
  karaokeCriteriaView,
  karaokeMarksOf,
  KaraokeRefusal,
  karaokeVoteRefusal,
  karaokeVoteScores,
  parseKaraokeCriteria,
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
} from "@/lib/main-wam/karaoke";
import type { MwGroup } from "@/lib/main-wam/types";
import { ServiceError } from "../config";
import { createPrivilegedClient } from "../supabase/admin";
import type { MainWamContext } from "./gate";
import { demoOn } from "./demo";
import { mwFail, mwMissing, type DbError } from "./errors";
import { readNewColumns } from "./kolom-baru";
import { readAllPages } from "../postgrest";
import { listGroupsReal } from "./read";

/*
 * Karaoke Battle on the server (migration 202612190003). Readers never throw for a table that is not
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

type Base = { migrated: boolean; turns: KaraokeTurn[]; live: KaraokeLive; bodWeight: number | null; criteria: KaraokeCriteria; shuffledAt: string | null; groups: MwGroup[] };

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
  const [rowsR, stateR, groupsR] = await Promise.all([
    readRows(),
    readKaraokeState("screen_mode,active_battle_id,voting_team,bod_weight_pct,shuffled_at"),
    groupsRead,
  ]);
  const groups = groupsR.data;
  if (rowsR.error) {
    if (mwMissing(rowsR.error as DbError)) return { migrated: false, turns: [], live: DEFAULT_LIVE, bodWeight: karaokeBodWeight(undefined), criteria: KARAOKE_CRITERIA, shuffledAt: null, groups };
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
  return { migrated: true, turns, live, bodWeight: karaokeBodWeight(state?.bod_weight_pct), criteria: parseKaraokeCriteria(state?.criteria), shuffledAt: str(state?.shuffled_at) || null, groups };
}

const groupList = (groups: MwGroup[]): KaraokeGroup[] => groups.map(g => ({ id: g.id, name: g.name, number: g.number }));
const roundOf = (base: Base, turn: { id: string } | null) => withRounds(base.turns).find(t => t.id === turn?.id)?.round ?? 1;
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

/** The participant's view: the performances, the live state, the counts and what I gave the kelompok on stage. */
export async function karaokeView(context: MainWamContext): Promise<KaraokeView> {
  const { viewer } = context;
  const isBod = viewer.roles.includes("bod");
  const base = await readBase();
  if (!base.turns.length && (await demoOn())) return sampleKaraokeView({ groupName: viewer.group?.name ?? "OPUS", isBod });
  const mineGroup = groupOfPerson(base.groups, viewer.id);
  const turn = base.live.voting ? activeTurn(base.turns, base.live) : null;
  const [counts, mineR] = await Promise.all([
    base.migrated ? countsFor(base) : Promise.resolve(EMPTY_COUNTS),
    turn?.groupId ? readNewColumns(all => db().from("mw_karaoke_votes").select(all).eq("battle_id", turn.id).eq("team_group_id", turn.groupId!).eq("voter_id", viewer.id).maybeSingle(), "is_bod,vocal,stage,teamwork", "creativity") : Promise.resolve({ data: null, error: null }),
  ]);
  const row = mineR.error ? null : (mineR.data as unknown as Row | null);
  const mine = row ? karaokeMarksOf(row, isBod, criteriaNow(base).list) : null;
  return {
    demo: false, migrated: base.migrated, turns: base.turns, live: base.live, counts, groups: groupList(base.groups), bodWeight: base.bodWeight, criteria: karaokeCriteriaView(criteriaNow(base)),
    shuffling: !base.live.voting && justShuffled(base.shuffledAt, Date.now(), wheelOrder(base.turns).length),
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
  return karaokeView(context);
}

/** How many scores are saved, for whichever kelompok. */
async function savedVotes(): Promise<number> {
  const { count, error } = await db().from("mw_karaoke_votes").select("id", { count: "exact", head: true });
  return error ? 0 : count ?? 0;
}

/** `testing`: WAM 2026 is in mode uji, so everything may be put back to the start. */
type ControlOptions = { testing?: boolean };
/** The panitia's view: the same, without "me". `shuffledAt` is for the wheel, on the stage and on the panitia's phone. */
export async function karaokeControlView({ testing = false }: ControlOptions = {}): Promise<KaraokeView> {
  const base = await readBase();
  if (!base.turns.length && (await demoOn())) return sampleKaraokeView();
  const [counts, votes] = base.migrated ? await Promise.all([countsFor(base), savedVotes()]) : [EMPTY_COUNTS, 0];
  return {
    demo: false, migrated: base.migrated, turns: base.turns, live: base.live, counts, groups: groupList(base.groups), bodWeight: base.bodWeight,
    criteria: karaokeCriteriaView(criteriaNow(base)), secondCriteria: karaokeCriteriaView(criteriaOf(base.criteria, 2)), orderLocked: isOrderLocked(base, votes > 0),
    shuffledAt: base.shuffledAt, shuffledAgo: base.shuffledAt ? Date.now() - Date.parse(base.shuffledAt) : null, canReset: testing && base.migrated, savedVotes: votes,
  };
}

const check = (result: { error: unknown }) => { if (result.error) mwFail(result.error as DbError, MIGRATION); };
const valuesOf = (turn: Pick<KaraokeTurn, "groupId" | "time" | "status">) => ({ group_a_id: turn.groupId, group_b_id: null, scheduled_time: turn.time, status: turn.status });

async function insertTurn(turn: Pick<KaraokeTurn, "groupId" | "time" | "status">, sort: number): Promise<string> {
  const { data, error } = await db().from("mw_karaoke_battles").insert({ ...valuesOf(turn), sort }).select("id").single();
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
  const voted = input.action === "shuffle" && await savedVotes() > 0;
  let next: { turns: KaraokeTurn[]; live: KaraokeLive };
  try {
    next = applyKaraokeStep({ turns: base.turns, live: base.live }, step, { groups: groupList(base.groups), voted });
  } catch (error) {
    if (error instanceof KaraokeRefusal) throw new ServiceError(409, error.message);
    throw error;
  }

  const switched = next.live.secondScored !== base.live.secondScored;
  const saveLive = async (activeId: string | null) => {
    const saved = await db().from("mw_karaoke_state").upsert({
      id: 1,
      screen_mode: next.live.screenMode === "tampil" ? "vs" : next.live.screenMode,
      active_battle_id: activeId,
      voting_team: next.live.voting ? "a" : null,
      ...(input.action === "shuffle" ? { shuffled_at: new Date().toISOString() } : input.action === "reset" ? { shuffled_at: null } : {}),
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
  let firstId: string | null = null;
  for (const turn of next.turns) {
    const old = before.get(turn.id);
    if (!old) {
      const id = await insertTurn(turn, turn.order);
      firstId ??= id;
    } else {
      firstId ??= old.id;
      if (old.groupId !== turn.groupId || old.time !== turn.time || old.status !== turn.status) check(await db().from("mw_karaoke_battles").update(valuesOf(turn)).eq("id", turn.id));
    }
  }

  // A shuffle on an empty schedule makes the first performance: the live row points at it.
  const activeId = input.action === "shuffle" ? firstId : next.live.activeId;
  const changed = switched || input.action === "shuffle" || activeId !== base.live.activeId || next.live.screenMode !== base.live.screenMode || next.live.voting !== base.live.voting;
  if (changed && input.action !== "reset") await saveLive(activeId);
  return karaokeControlView({ testing });
}
