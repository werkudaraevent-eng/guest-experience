import "server-only";
import {
  activeBattle,
  applyKaraokeStep,
  countedTeam,
  EMPTY_COUNTS,
  KARAOKE_SCREEN_MODES,
  KaraokeRefusal,
  karaokeVoteRefusal,
  performerId,
  sampleKaraokeView,
  UNSET_GROUP,
  type KaraokeBattle,
  type KaraokeControlInput,
  type KaraokeCounts,
  type KaraokeGroup,
  type KaraokeLive,
  type KaraokeScores,
  type KaraokeScreenMode,
  type KaraokeView,
  type KaraokeVoteInput,
} from "@/lib/main-wam/karaoke";
import type { MwGroup } from "@/lib/main-wam/types";
import { ServiceError } from "../config";
import { createPrivilegedClient } from "../supabase/admin";
import type { MainWamContext } from "./gate";
import { demoOn } from "./demo";
import { mwFail, mwMissing, type DbError } from "./errors";
import { listGroupsReal } from "./read";

/*
 * Karaoke Battle on the server (migration 202612190003). Readers never throw for a table that is not
 * there yet (an empty view, migrated false); writers answer 503 then. Mode demo with no battle saved
 * gives the sample (src/lib/main-wam/karaoke.ts), and writes in Mode demo are refused by the gate.
 * The live row mw_karaoke_state (id 1) is made by the first step when Admin has not saved it yet;
 * a step writes only its own columns, so Admin's "Ikut klasemen" and BOD weight stay.
 */

const MIGRATION = "202612190003_main_wam_games.sql";
const db = () => createPrivilegedClient();
type Row = Record<string, unknown>;
const str = (value: unknown) => (typeof value === "string" ? value : "");
const DEFAULT_LIVE: KaraokeLive = { screenMode: "tim", activeBattleId: null, votingTeam: null };

type Base = { migrated: boolean; battles: KaraokeBattle[]; live: KaraokeLive; bodWeight: number; groups: MwGroup[] };

async function readBase(): Promise<Base> {
  const groupsRead = listGroupsReal().catch(() => ({ data: [] as MwGroup[], migrated: false }));
  const [battlesR, stateR, groupsR] = await Promise.all([
    db().from("mw_karaoke_battles").select("id,sort,group_a_id,group_b_id,scheduled_time,status").order("sort").limit(200),
    db().from("mw_karaoke_state").select("screen_mode,active_battle_id,voting_team,bod_weight_pct").eq("id", 1).maybeSingle(),
    groupsRead,
  ]);
  const groups = groupsR.data;
  if (battlesR.error) {
    if (mwMissing(battlesR.error as DbError)) return { migrated: false, battles: [], live: DEFAULT_LIVE, bodWeight: 60, groups };
    mwFail(battlesR.error as DbError, MIGRATION);
  }
  const name = (id: string | null) => (id ? groups.find(g => g.id === id)?.name ?? UNSET_GROUP : UNSET_GROUP);
  const battles = ((battlesR.data ?? []) as Row[]).map((row, i): KaraokeBattle => {
    const status = str(row.status);
    const a = str(row.group_a_id) || null;
    const b = str(row.group_b_id) || null;
    return { id: str(row.id), order: i + 1, time: str(row.scheduled_time), status: status === "berlangsung" || status === "selesai" ? status : "menunggu", groupAId: a, groupBId: b, groupA: name(a), groupB: name(b) };
  });
  const state = stateR.error ? null : (stateR.data as Row | null);
  const mode = str(state?.screen_mode) as KaraokeScreenMode;
  const team = str(state?.voting_team);
  const live: KaraokeLive = {
    screenMode: KARAOKE_SCREEN_MODES.includes(mode) ? mode : "tim",
    activeBattleId: str(state?.active_battle_id) || null,
    votingTeam: team === "a" || team === "b" ? team : null,
  };
  const weight = Number(state?.bod_weight_pct);
  return { migrated: true, battles, live, bodWeight: Number.isFinite(weight) ? weight : 60, groups };
}

const groupList = (groups: MwGroup[]): KaraokeGroup[] => groups.map(g => ({ id: g.id, name: g.name }));
const groupOfPerson = (groups: MwGroup[], employeeId: string) => groups.find(g => g.members.some(m => m.employeeId === employeeId)) ?? null;

/** Votes in for the performance now (or just) scored, and who may vote: everyone in another kelompok, and the BOD. */
async function countsFor(base: Base): Promise<KaraokeCounts> {
  const battle = activeBattle(base.battles, base.live);
  const team = countedTeam(battle, base.live);
  const performer = battle && team ? performerId(battle, team) : null;
  const audienceTotal = base.groups.filter(g => g.id !== performer).reduce((sum, g) => sum + g.members.length, 0);
  const [votesR, bodR] = await Promise.all([
    battle && performer ? db().from("mw_karaoke_votes").select("is_bod").eq("battle_id", battle.id).eq("team_group_id", performer).limit(1000) : Promise.resolve({ data: [], error: null }),
    db().from("pw_roles").select("employee_id").eq("role", "bod").limit(100),
  ]);
  const votes = votesR.error ? [] : ((votesR.data ?? []) as Row[]);
  const bod = votes.filter(v => v.is_bod === true).length;
  return { audience: votes.length - bod, audienceTotal, bod, bodTotal: bodR.error ? 0 : (bodR.data ?? []).length };
}

/** The participant's view: the battles, the live state, the counts and my own scores for the kelompok on stage. */
export async function karaokeView(context: MainWamContext): Promise<KaraokeView> {
  const { viewer } = context;
  const isBod = viewer.roles.includes("bod");
  const base = await readBase();
  if (!base.battles.length && (await demoOn())) return sampleKaraokeView({ groupName: viewer.group?.name ?? "OPUS", isBod });
  const mineGroup = groupOfPerson(base.groups, viewer.id);
  const battle = activeBattle(base.battles, base.live);
  const team = base.live.votingTeam;
  const performer = battle && team && battle.id === base.live.activeBattleId ? performerId(battle, team) : null;
  const [counts, mineR] = await Promise.all([
    base.migrated ? countsFor(base) : Promise.resolve(EMPTY_COUNTS),
    battle && performer ? db().from("mw_karaoke_votes").select("vocal,stage,teamwork").eq("battle_id", battle.id).eq("team_group_id", performer).eq("voter_id", viewer.id).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ]);
  const row = mineR.error ? null : (mineR.data as Row | null);
  const mine: KaraokeScores | null = row ? { vocal: Number(row.vocal), stage: Number(row.stage), teamwork: Number(row.teamwork) } : null;
  return {
    demo: false, migrated: base.migrated, battles: base.battles, live: base.live, counts, groups: groupList(base.groups), bodWeight: base.bodWeight,
    me: { groupId: mineGroup?.id ?? null, groupName: mineGroup?.name ?? viewer.group?.name ?? "", isBod, mine },
  };
}

/**
 * My three scores for the kelompok on stage: refused for my own kelompok, outside a kelompok unless BOD,
 * and when that performance's vote is not open. One row per person per performance (unique in the
 * table): sending again replaces it. A BOD's row is marked is_bod, the jury score.
 */
export async function voteKaraoke(context: MainWamContext, input: KaraokeVoteInput): Promise<KaraokeView> {
  const base = await readBase();
  if (!base.migrated) throw new ServiceError(503, "Fitur ini menunggu pembaruan sistem. Hubungi tim CoE.");
  const battle = base.battles.find(b => b.id === input.battleId) ?? null;
  const isBod = context.viewer.roles.includes("bod");
  const voterGroup = groupOfPerson(base.groups, context.viewer.id);
  const refusal = karaokeVoteRefusal({ battle, live: base.live, team: input.team, voter: { groupId: voterGroup?.id ?? null, isBod } });
  if (refusal) throw new ServiceError(409, refusal);
  const { error } = await db().from("mw_karaoke_votes").upsert({
    battle_id: battle!.id,
    team_group_id: performerId(battle!, input.team),
    voter_id: context.viewer.id,
    is_bod: isBod,
    vocal: input.vocal,
    stage: input.stage,
    teamwork: input.teamwork,
    updated_at: new Date().toISOString(),
  }, { onConflict: "battle_id,team_group_id,voter_id" });
  if (error) mwFail(error as DbError, MIGRATION);
  return karaokeView(context);
}

/** The panitia's view: the same, with every kelompok to pair and no "me". */
export async function karaokeControlView(): Promise<KaraokeView> {
  const base = await readBase();
  if (!base.battles.length && (await demoOn())) return sampleKaraokeView();
  const counts = base.migrated ? await countsFor(base) : EMPTY_COUNTS;
  return { demo: false, migrated: base.migrated, battles: base.battles, live: base.live, counts, groups: groupList(base.groups), bodWeight: base.bodWeight };
}

const check = (result: { error: unknown }) => { if (result.error) mwFail(result.error as DbError, MIGRATION); };

/** One step of the panitia, applied to what is saved: the changed battles, then the live row. */
export async function controlKaraoke(input: KaraokeControlInput): Promise<KaraokeView> {
  const base = await readBase();
  if (!base.migrated) throw new ServiceError(503, "Fitur ini menunggu pembaruan sistem. Hubungi tim CoE.");
  let next: { battles: KaraokeBattle[]; live: KaraokeLive };
  try {
    next = applyKaraokeStep({ battles: base.battles, live: base.live }, input, { groups: groupList(base.groups) });
  } catch (error) {
    if (error instanceof KaraokeRefusal) throw new ServiceError(409, error.message);
    throw error;
  }

  const before = new Map(base.battles.map(b => [b.id, b]));
  const kept = new Set(next.battles.map(b => b.id));
  for (const old of base.battles) if (!kept.has(old.id)) check(await db().from("mw_karaoke_battles").delete().eq("id", old.id));
  let lastSort = base.battles.length;
  const inserted: string[] = [];
  for (const battle of next.battles) {
    const values = { group_a_id: battle.groupAId, group_b_id: battle.groupBId, scheduled_time: battle.time, status: battle.status };
    const old = battle.id ? before.get(battle.id) : undefined;
    if (!old) {
      const { data, error } = await db().from("mw_karaoke_battles").insert({ ...values, sort: ++lastSort }).select("id").single();
      if (error) mwFail(error as DbError, MIGRATION);
      inserted.push(str((data as Row | null)?.id));
      continue;
    }
    if (old.groupAId !== battle.groupAId || old.groupBId !== battle.groupBId || old.time !== battle.time || old.status !== battle.status) {
      check(await db().from("mw_karaoke_battles").update(values).eq("id", battle.id));
    }
  }

  // A shuffle that made the first battle new points the live row at the inserted one.
  const activeId = next.live.activeBattleId || (input.action === "shuffle" ? inserted[0] ?? null : null);
  const liveChanged = activeId !== base.live.activeBattleId || next.live.screenMode !== base.live.screenMode || next.live.votingTeam !== base.live.votingTeam;
  if (liveChanged || input.action === "shuffle") {
    check(await db().from("mw_karaoke_state").upsert({
      id: 1,
      screen_mode: next.live.screenMode,
      active_battle_id: activeId,
      voting_team: next.live.votingTeam,
      ...(input.action === "shuffle" ? { shuffled_at: new Date().toISOString() } : {}),
      updated_at: new Date().toISOString(),
    }, { onConflict: "id" }));
  }
  return karaokeControlView();
}
