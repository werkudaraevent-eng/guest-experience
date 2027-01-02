import "server-only";
import {
  activeTurn,
  applyKaraokeStep,
  countedGroup,
  EMPTY_COUNTS,
  favoritProblem,
  favoritStep,
  favoritTally,
  favoritVoteRefusal,
  favoritWinners,
  hideOrder,
  inOrder,
  isScoredRound,
  KARAOKE_CRITERIA,
  KARAOKE_JURY_MIGRATION,
  KARAOKE_SCREEN_MODES,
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
  wheelMs,
  wheelOrder,
  withRounds,
  type Favorit,
  type FavoritPhase,
  type FavoritResult,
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
import { refuseControlWhileLocked } from "./kunci";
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
/** The vote for the favourite of the second round: where it stands, and the winners from the moment they are told. A pick is a row of mw_karaoke_votes on the kelompok's second performance. */
const FAVORIT_KEY = "mwk_favorit";
/** The telling of the winner a stage screen has read, and when. The phones wait for it, as with the podium. */
const FAVORIT_TV_KEY = "mwk_favorit_tv";
const FAVORIT_KEYS = [FAVORIT_KEY, FAVORIT_TV_KEY];
/** The start of the wheel a stage screen has read to its end, and when. The phones wait for it, as with the podium (owner, 2 Jan 2027). */
const WHEEL_TV_KEY = "mwk_roda_tv";
type SavedPodium = { ranking: RankedGroup[]; opened: number; before: number; at: string; /** When a stage screen read this press; null: none has. */ seenAt: string | null };
type SavedFavorit = { phase: FavoritPhase; onScreen: boolean; winners: FavoritResult[]; at: string; /** When a stage screen read the winner; null: none has. */ seenAt: string | null };
/** What the panitia shows on the screens beside the performances themselves. */
async function readShown(): Promise<{ podium: SavedPodium | null; favorit: SavedFavorit | null; wheelSeenAt: (press: string) => string | null }> {
  const { data, error } = await db().from("pw_settings").select("key,value").in("key", [...PODIUM_KEYS, ...FAVORIT_KEYS, WHEEL_TV_KEY]);
  const saved = new Map((error ? [] : ((data ?? []) as Row[])).map(row => [str(row.key), row.value]));
  return { podium: podiumFrom(saved), favorit: favoritFrom(saved), wheelSeenAt: press => seenAt(saved, WHEEL_TV_KEY, press) };
}
/** When the screen read this press, from what it left under its key. */
const seenAt = (saved: ReadonlyMap<string, unknown>, key: string, press: string): string | null => {
  const tv = saved.get(key) as { press?: unknown; at?: unknown } | null | undefined;
  return press && str(tv?.press) === press ? str(tv?.at) : null;
};
function favoritFrom(saved: ReadonlyMap<string, unknown>): SavedFavorit | null {
  const value = saved.get(FAVORIT_KEY) as Partial<SavedFavorit> | null | undefined;
  if (value?.phase !== "buka" && value?.phase !== "tutup" && value?.phase !== "umum") return null;
  return { phase: value.phase, onScreen: value.onScreen === true, winners: Array.isArray(value.winners) ? value.winners : [], at: str(value.at), seenAt: seenAt(saved, FAVORIT_TV_KEY, str(value.at)) };
}
function podiumFrom(saved: ReadonlyMap<string, unknown>): SavedPodium | null {
  const value = saved.get(PODIUM_KEY) as Partial<SavedPodium> | null | undefined;
  if (!value || !Array.isArray(value.ranking) || typeof value.opened !== "number") return null;
  return { ranking: value.ranking.map(row => ({ id: str(row?.id), rank: Number(row?.rank) || 0, percent: typeof row?.percent === "number" ? row.percent : null })), opened: value.opened, before: Number(value.before) || 0, at: str(value.at), seenAt: seenAt(saved, PODIUM_TV_KEY, str(value.at)) };
}

type Base = { podium: SavedPodium | null; favorit: SavedFavorit | null; migrated: boolean; turns: KaraokeTurn[]; live: KaraokeLive; bodWeight: number | null; criteria: KaraokeCriteria; shuffledAt: string | null; /** When a stage screen read the order this wheel told; null: none has. */ orderSeenAt: string | null; groups: MwGroup[] };

type StateRead = { data: Row | null; error: DbError | null; fresh: boolean };
/** Admin's settings on the live row, with the criteria once migration 202612260021 has run (`fresh`). */
export async function readKaraokeState(columns: string): Promise<StateRead> {
  return await readNewColumns(all => db().from("mw_karaoke_state").select(all).eq("id", 1).maybeSingle(), columns, "criteria") as unknown as StateRead;
}

/** Every score that counts for the points: those of the first round. What is saved on a second performance is a pick for the favourite. */
export async function readKaraokeVotes() {
  const [votes, rowsR] = await Promise.all([readVotes(), readRows()]);
  if (votes.error) return votes;
  const rounds = new Map(withRounds(inOrder(turnsOf(((rowsR.data ?? []) as Row[]).map(karaokeRowOf)))).map(turn => [turn.id, turn.round]));
  return { ...votes, data: (votes.data ?? []).filter(vote => isScoredRound(rounds.get(vote.battle_id) ?? 1)) };
}

/** Every vote, with the fourth score once migration 202612280060 has run. */
const readVotes = () =>
  readNewColumns(all => readAllPages<KaraokeVoteRow>((from, to) => db().from("mw_karaoke_votes").select(all).order("id").range(from, to) as never), "battle_id,team_group_id,is_bod,vocal,stage,teamwork", "creativity");

async function readBase(): Promise<Base> {
  const groupsRead = listGroupsReal().catch(() => ({ data: [] as MwGroup[], migrated: false }));
  const [rowsR, stateR, groupsR, shown] = await Promise.all([
    readRows(),
    readKaraokeState("screen_mode,active_battle_id,voting_team,bod_weight_pct,shuffled_at"),
    groupsRead,
    readShown(),
  ]);
  const groups = groupsR.data;
  if (rowsR.error) {
    if (mwMissing(rowsR.error as DbError)) return { podium: null, favorit: null, migrated: false, turns: [], live: DEFAULT_LIVE, bodWeight: karaokeBodWeight(undefined), criteria: KARAOKE_CRITERIA, shuffledAt: null, orderSeenAt: null, groups };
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
  };
  // A performance added or opened again takes the podium and the vote for the favourite away.
  return { podium: podiumProblem({ turns, live }) ? null : shown.podium, favorit: favoritProblem({ turns, live }) ? null : shown.favorit, migrated: true, turns, live, bodWeight: karaokeBodWeight(state?.bod_weight_pct), criteria: parseKaraokeCriteria(state?.criteria), shuffledAt: str(state?.shuffled_at) || null, orderSeenAt: shown.wheelSeenAt(str(state?.shuffled_at)), groups };
}

const groupList = (groups: MwGroup[]): KaraokeGroup[] => groups.map(g => ({ id: g.id, name: g.name, number: g.number }));
const roundOf = (base: Base, turn: { id: string } | null) => withRounds(base.turns).find(t => t.id === turn?.id)?.round ?? 1;
const orderOf = (base: Base) => orderState(base.shuffledAt, Date.now(), wheelOrder(base.turns).length);
/** Somebody was scored already: the evening goes on, also without a stage screen. */
const begun = (base: Base) => base.live.voting || base.turns.some(turn => turn.status !== "menunggu");
/** The same on a phone: for it the wheel still turns until a moment after a stage screen has read the whole order, however long that takes, or until the first scoring opens. */
function phoneOrderOf(base: Base) {
  const order = orderOf(base);
  if (order !== "terbuka" || !base.turns.length || begun(base)) return order;
  return base.orderSeenAt && Date.now() - Date.parse(base.orderSeenAt) >= PODIUM_PHONE_MS ? order : "roda";
}
/** The state as the room may know it: until the wheel has told the order nobody waiting has a kelompok. While it turns only the stage screen has them, to stop at (`phone`: not it). */
function roomOf(base: Base, phone: boolean): Omit<Base, "turns"> & { turns: (KaraokeTurn & { round: number })[] } {
  const order = phone ? phoneOrderOf(base) : orderOf(base);
  return { ...base, turns: order === "tertutup" || (phone && order === "roda") ? hideOrder(base.turns) : withRounds(base.turns) };
}
/** How many places a phone may tell: the last press only a moment after a stage screen has read it. */
const phoneOpened = ({ opened, before, seenAt }: SavedPodium) => (seenAt && Date.now() - Date.parse(seenAt) >= PODIUM_PHONE_MS ? opened : Math.min(before, opened));
/** The places of the podium already told, on the stage screen or on a phone. */
function podiumFor({ podium, groups }: Base, phone: boolean): Podium | null {
  if (!podium) return null;
  return phone ? podiumOf(podium.ranking, phoneOpened(podium), groups) : { ...podiumOf(podium.ranking, podium.opened, groups), at: podium.at };
}

const groupOfPerson = (groups: MwGroup[], employeeId: string) => groups.find(g => g.members.some(m => m.employeeId === employeeId)) ?? null;

/**
 * Votes in for the performance now (or just) scored, and who may vote. A BOD counts only as jury, never as
 * audience, and nobody of the kelompok on stage: it does not score itself (owner, 28 Dec 2026).
 */
async function countsFor(base: Base): Promise<KaraokeCounts> {
  const turn = activeTurn(base.turns, base.live);
  const performer = isScoredRound(roundOf(base, turn)) ? countedGroup(turn) : null;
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
  const mine = row ? karaokeMarksOf(row, isBod, base.criteria.list) : null;
  return {
    demo: false, migrated: base.migrated, turns: base.turns, live: base.live, counts, groups: groupList(base.groups), bodWeight: base.bodWeight, criteria: karaokeCriteriaView(base.criteria),
    order: phoneOrderOf(saved), podium: podiumFor(base, true), favorit: await favoritFor(saved, viewer.id),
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
  const scores = karaokeVoteScores(input, base.criteria.list);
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

/** The kelompok that sang twice, by the second performance their votes are kept on. */
const favoritTurns = (base: Base) => withRounds(base.turns).flatMap(turn => (turn.round === 2 && turn.groupId ? [{ id: turn.id, groupId: turn.groupId }] : []));
const favoritTeams = (base: Base) => { const sang = new Set(favoritTurns(base).map(turn => turn.groupId)); return base.groups.filter(group => sang.has(group.id)).map(({ id, number, name }) => ({ id, number, name })); };
/** Every saved pick, the first to vote in front. */
async function favoritVotes(base: Base): Promise<{ voter: string; group: string; at: string }[]> {
  const ids = favoritTurns(base).map(turn => turn.id);
  if (!ids.length) return [];
  const { data, error } = await db().from("mw_karaoke_votes").select("voter_id,team_group_id,updated_at").in("battle_id", ids).order("updated_at").order("voter_id").limit(1000);
  if (error) mwFail(error as DbError, MIGRATION);
  return ((data ?? []) as Row[]).map(row => ({ voter: str(row.voter_id), group: str(row.team_group_id), at: str(row.updated_at) }));
}
/** Who voted for the favourite so far, for their faces on the stage screen. */
export async function favoritVoters(): Promise<string[]> {
  return [...new Set((await favoritVotes(await readBase())).map(vote => vote.voter))];
}
/** The vote for the favourite as a phone or the stage screen may know it: the winner only once told, and on a phone only a moment after a stage screen has read it. */
async function favoritFor(base: Base, viewerId: string | null, phone = true): Promise<Favorit | null> {
  const { favorit } = base;
  if (!favorit) return null;
  const [votes, bodR] = await Promise.all([favoritVotes(base), db().from("pw_roles").select("employee_id").eq("role", "bod").limit(100)]);
  const waiting = favorit.phase === "umum" && phone && !(favorit.seenAt && Date.now() - Date.parse(favorit.seenAt) >= PODIUM_PHONE_MS);
  const mine = viewerId ? votes.filter(vote => vote.voter === viewerId).at(-1)?.group ?? null : undefined;
  return {
    phase: waiting ? "tutup" : favorit.phase, onScreen: favorit.onScreen, teams: favoritTeams(base), voted: new Set(votes.map(vote => vote.voter)).size,
    total: new Set([...base.groups.flatMap(group => group.members.map(m => m.employeeId)), ...(bodR.error ? [] : ((bodR.data ?? []) as Row[]).map(row => str(row.employee_id)))]).size,
    winners: favorit.phase === "umum" && !waiting ? favorit.winners : [], ...(viewerId ? { mine } : {}),
  };
}

/** My favourite of the second round. One per person: the new pick is saved first, then an earlier one goes; should that fail, the last one counts (favoritTally). */
export async function voteFavorit(context: MainWamContext, groupId: string): Promise<KaraokeView> {
  const base = await readBase();
  if (!base.migrated) throw new ServiceError(503, "Fitur ini menunggu pembaruan sistem. Hubungi tim CoE.");
  const isBod = context.viewer.roles.includes("bod");
  const refusal = favoritVoteRefusal({ favorit: base.favorit && { phase: base.favorit.phase, teams: favoritTeams(base) }, groupId, voter: { groupId: groupOfPerson(base.groups, context.viewer.id)?.id ?? null, isBod } });
  if (refusal) throw new ServiceError(409, refusal);
  const turns = favoritTurns(base), picked = turns.find(turn => turn.groupId === groupId)!;
  // The table wants its scores filled in; for a pick they mean nothing.
  const { error } = await db().from("mw_karaoke_votes").upsert({
    battle_id: picked.id, team_group_id: groupId, voter_id: context.viewer.id, is_bod: isBod, vocal: 0, stage: 0, teamwork: 0, updated_at: new Date().toISOString(),
  }, { onConflict: "battle_id,team_group_id,voter_id" });
  if (error) mwFail(error as DbError, MIGRATION);
  const others = turns.filter(turn => turn.id !== picked.id).map(turn => turn.id);
  if (others.length) check(await db().from("mw_karaoke_votes").delete().eq("voter_id", context.viewer.id).in("battle_id", others));
  return karaokeView(context, { now: true });
}

/** One step of the panitia in the vote for the favourite. The winners are counted when they are told and stay. */
async function stepFavorit(base: Base, step: "buka" | "tutup" | "umumkan" | "sembunyi"): Promise<void> {
  const { voted, tally } = favoritTally(step === "umumkan" ? await favoritVotes(base) : [], favoritTeams(base));
  let next: ReturnType<typeof favoritStep>;
  try {
    next = favoritStep(base.favorit, step, voted);
  } catch (error) {
    if (error instanceof KaraokeRefusal) throw new ServiceError(409, error.message);
    throw error;
  }
  const told = base.favorit?.phase === "umum" ? base.favorit : null;
  await saveSetting(FAVORIT_KEY, { ...next, winners: next.phase !== "umum" ? [] : told?.winners ?? favoritWinners(tally), at: told?.at ?? new Date().toISOString() });
}

/** What the stage screen (or `phone`: the participants' live page) reads. */
export async function karaokeStage(phone: boolean) {
  const saved = await readBase();
  const base = roomOf(saved, phone);
  const demo = !base.turns.length && (await demoOn());
  const order = phone ? phoneOrderOf(saved) : orderOf(saved);
  return {
    orderTold: !phone && order === "terbuka" && !saved.orderSeenAt ? saved.shuffledAt : null,
    favorit: base.favorit ? { ...(await favoritFor(saved, null, phone)), at: phone ? undefined : base.favorit.at } as Favorit : null,
    demo, order, turns: base.turns, live: base.live, groups: base.groups, shuffledAt: !phone && order === "roda" ? saved.shuffledAt : null, podium: podiumFor(base, phone),
    counts: base.migrated ? await countsFor(base) : EMPTY_COUNTS,
    criteria: karaokeCriteriaView(base.criteria),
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

/** A stage screen has read who the favourite is: from here the phones may follow. The first reading counts. */
export async function noteStageFavorit({ at: press, phase, onScreen }: Pick<Favorit, "at" | "phase" | "onScreen">): Promise<void> {
  if (!press || phase !== "umum" || !onScreen) return;
  const { data, error } = await db().from("pw_settings").select("value").eq("key", FAVORIT_TV_KEY).maybeSingle();
  if (error || str(((data as Row | null)?.value as Row | null)?.press) === press) return;
  await saveSetting(FAVORIT_TV_KEY, { press, at: new Date().toISOString() });
}

/** A stage screen has read the whole order of the wheel started at `press`: from here the phones may follow. */
export const noteStageOrder = (press: string) => saveSetting(WHEEL_TV_KEY, { press, at: new Date().toISOString() });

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
  return Date.now() - Date.parse((await karaokeToldAt()) ?? "") >= PODIUM_PHONE_MS;
}
/** When the podium was told to the winner; null while it was not. */
export async function karaokeToldAt(): Promise<string | null> {
  const { data, error } = await db().from("pw_settings").select("value").eq("key", PODIUM_DONE_KEY).maybeSingle();
  const value = (error ? null : (data as Row | null)?.value) as { at?: unknown } | null | undefined;
  return str(value?.at) || null;
}

/** How many scores are saved, for whichever kelompok. */
async function savedVotes(): Promise<number> {
  const { count, error } = await db().from("mw_karaoke_votes").select("id", { count: "exact", head: true });
  return error ? 0 : count ?? 0;
}

/** The panitia's side: how everyone voted, once the vote is closed. */
async function favoritForPanitia(base: Base): Promise<Favorit | null> {
  const view = await favoritFor(base, null, false);
  if (!view || !base.favorit) return null;
  const { at, seenAt, phase, onScreen } = base.favorit;
  return { ...view, ...(phase === "buka" ? {} : { tally: favoritTally(await favoritVotes(base), view.teams).tally }), screenLate: phase === "umum" && onScreen && !seenAt && Date.now() - Date.parse(at) > PODIUM_SCREEN_LATE_MS };
}

/** `testing`: WAM 2026 is in mode uji, so everything may be put back to the start. */
type ControlOptions = { testing?: boolean };
/** The panitia's view: the same, without "me". `shuffledAt` is when the wheel was started. */
export async function karaokeControlView({ testing = false }: ControlOptions = {}): Promise<KaraokeView> {
  const base = await readBase();
  if (!base.turns.length && (await demoOn())) return sampleKaraokeView();
  const [counts, votes, favorit] = base.migrated ? await Promise.all([countsFor(base), savedVotes(), favoritForPanitia(base)]) : [EMPTY_COUNTS, 0, null];
  return {
    demo: false, migrated: base.migrated, turns: base.turns, live: base.live, order: orderOf(base), counts, groups: groupList(base.groups), bodWeight: base.bodWeight,
    podium: base.podium && { ...podiumOf(base.podium.ranking, base.podium.opened, base.groups, true), screenLate: !base.podium.seenAt && Date.now() - Date.parse(base.podium.at) > PODIUM_SCREEN_LATE_MS },
    favorit, criteria: karaokeCriteriaView(base.criteria),
    orderLate: !base.orderSeenAt && phoneOrderOf(base) !== orderOf(base) && Date.now() - Date.parse(base.shuffledAt!) > wheelMs(wheelOrder(base.turns).length) + PODIUM_SCREEN_LATE_MS,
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
  if (input.action === "vote_open" || (input.action === "favorit" && input.step === "buka")) await refuseControlWhileLocked("karaoke");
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

  if (input.action === "favorit") {
    if (base.podium) throw new ServiceError(409, "Tutup podium dulu.");
    await stepFavorit(base, input.step);
    return karaokeControlView({ testing });
  }
  if (input.action === "podium") {
    if (input.opened !== null && base.favorit?.phase === "buka") throw new ServiceError(409, "Tutup vote Favorit dulu sebelum membuka podium.");
    if (base.favorit?.onScreen) await stepFavorit(base, "sembunyi");
    await savePodium(base, input.opened);
    return karaokeControlView({ testing });
  }
  // Any other step is about the performances again, and new scores wait for a new podium.
  if (base.podium) await savePodium(base, null);
  if (input.action === "vote_open" || input.action === "reset") await removeSettings([PODIUM_DONE_KEY]);
  if (input.action === "reset") await removeSettings(FAVORIT_KEYS);
  else if (input.action === "screen" && base.favorit?.onScreen) await stepFavorit(base, "sembunyi");

  const saveLive = async (activeId: string | null) => {
    const saved = await db().from("mw_karaoke_state").upsert({
      id: 1,
      screen_mode: next.live.screenMode === "tampil" ? "vs" : next.live.screenMode,
      active_battle_id: activeId,
      voting_team: next.live.voting ? "a" : null,
      ...(input.action === "spin" ? { shuffled_at: new Date().toISOString() } : input.action === "reset" || input.action === "shuffle" ? { shuffled_at: null } : {}),
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
    if (saved.error) mwFail(saved.error as DbError, MIGRATION);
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

  const changed = input.action === "spin" || activeId !== base.live.activeId || next.live.screenMode !== base.live.screenMode || next.live.voting !== base.live.voting;
  if (changed && input.action !== "reset") await saveLive(activeId);
  return karaokeControlView({ testing });
}
