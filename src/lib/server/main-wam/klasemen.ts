import "server-only";
import { cache } from "react";
import { gtsTeamPoints } from "@/lib/main-wam/gts";
import { karaokePoints, type KaraokeVoteRow } from "@/lib/main-wam/karaoke";
import { EMPTY_SCORES, type GroupScores, type GroupStanding } from "@/lib/main-wam/klasemen";
import { SAMPLE_GROUPS_V2 } from "@/lib/main-wam/sample-v2";
import { createPrivilegedClient } from "../supabase/admin";
import { demoOn } from "./demo";
import { allMissions } from "./misi/read";
import { mainWamPeople } from "./people";
import { listGroupsReal } from "./read";

/*
 * The Klasemen kelompok from what is saved (owner, 23 Dec 2026: the screens showed sample numbers; they must
 * start empty). Per kelompok:
 *   gts      its members' Guess the Spot attempts (mw_gts_attempts.points) averaged over all its members (gtsTeamPoints)
 *   bingo    the points of every Night Bingo cell it has an approved ("sah") photo for, once per cell
 *   wahana   the points of every ride it has an approved ("sah") photo for, once per ride
 *   misi     its Misi kelompok (the highest entry per mission) plus every member's Misi mandiri
 *   momen    its members' Momen posts and gratitude bonuses; karbon: their Jejak karbon (owner, 23 Dec 2026)
 *   karaoke  per performance: the audience's average and the BOD's average (each vote = its three scores averaged)
 *            mixed by the BOD weight of mw_karaoke_state, x 10; nothing with "Ikut klasemen" off (karaokePoints)
 *   each game also takes the panitia's adjustments of its source; "vote" and "lain" go to adjustment
 * A table that is not there yet, or a read that fails, counts as 0: the Klasemen never breaks a screen.
 * Mode demo with no kelompok saved shows the sample kelompok (the only place the sample numbers remain).
 */

const db = () => createPrivilegedClient();
type Rows<T> = Promise<T[]>;
const rows = async <T,>(query: PromiseLike<{ data: unknown; error: unknown }>): Rows<T> => {
  try { const { data, error } = await query; return error ? [] : ((data ?? []) as T[]); } catch { return []; }
};

async function standingsUncached(): Promise<GroupStanding[]> {
  const groups = (await listGroupsReal().catch(() => ({ data: [] }))).data;
  if (!groups.length) {
    if (!(await demoOn())) return [];
    return SAMPLE_GROUPS_V2.map(group => ({ id: group.id, number: group.number, name: group.name, members: group.members.map(m => ({ id: m.id, name: m.name, department: m.department })), scores: { ...group.scores, momen: 0, karbon: 0 } }));
  }

  const missions = await allMissions().catch(() => ({ data: [] as { id: string; scope?: string }[] }));
  const shared = new Set(missions.data.filter(mission => mission.scope === "kelompok").map(mission => mission.id));
  const [people, gts, bingoCells, bingo, rides, wahana, entries, adjustments, karaokeVotes, karaokeState] = await Promise.all([
    mainWamPeople().catch(() => new Map<string, { name: string; department: string }>()),
    rows<{ group_id: string | null; points: number | null }>(db().from("mw_gts_attempts").select("group_id,points").limit(20_000)),
    rows<{ id: string; points: number | null }>(db().from("mw_bingo_cells").select("id,points").limit(500)),
    rows<{ group_id: string | null; cell_id: string }>(db().from("mw_bingo_submissions").select("group_id,cell_id").eq("status", "sah").limit(20_000)),
    rows<{ id: string; points: number | null }>(db().from("mw_wahana_rides").select("id,points").limit(500)),
    rows<{ group_id: string | null; ride_id: string }>(db().from("mw_wahana_submissions").select("group_id,ride_id").eq("status", "sah").limit(20_000)),
    rows<{ employee_id: string; points: number | null; kind: string; mission_id: string | null }>(db().from("mw_point_entries").select("employee_id,points,kind,mission_id").limit(50_000)),
    rows<{ group_id: string; source: string; points: number | null }>(db().from("mw_group_point_adjustments").select("group_id,source,points").limit(20_000)),
    rows<KaraokeVoteRow>(db().from("mw_karaoke_votes").select("battle_id,team_group_id,is_bod,vocal,stage,teamwork").limit(20_000)),
    rows<{ include_standings: boolean | null; bod_weight_pct: number | null }>(db().from("mw_karaoke_state").select("include_standings,bod_weight_pct").eq("id", 1).limit(1)),
  ]);

  const groupOf = new Map<string, string>();
  for (const group of groups) for (const member of group.members) groupOf.set(member.employeeId, group.id);
  const scores = new Map<string, GroupScores>(groups.map(group => [group.id, { ...EMPTY_SCORES }]));
  const add = (groupId: string | null | undefined, key: keyof GroupScores, points: number | null | undefined) => {
    const sum = groupId ? scores.get(groupId) : undefined;
    if (sum && points) sum[key] += points;
  };

  const gtsTotals = new Map<string, number>();
  for (const row of gts) if (row.group_id) gtsTotals.set(row.group_id, (gtsTotals.get(row.group_id) ?? 0) + (row.points ?? 0));
  for (const group of groups) add(group.id, "gts", gtsTeamPoints(gtsTotals.get(group.id) ?? 0, group.members.length));
  const cellPoints = new Map(bingoCells.map(cell => [cell.id, cell.points ?? 0]));
  for (const key of new Set(bingo.map(row => `${row.group_id}|${row.cell_id}`))) { const [group, cell] = key.split("|"); add(group, "bingo", cellPoints.get(cell)); }
  const ridePoints = new Map(rides.map(ride => [ride.id, ride.points ?? 0]));
  for (const key of new Set(wahana.map(row => `${row.group_id}|${row.ride_id}`))) { const [group, ride] = key.split("|"); add(group, "wahana", ridePoints.get(ride)); }

  // Misi: a Misi kelompok counts once per kelompok (its highest entry); a Misi mandiri counts for the member's kelompok too.
  const best = new Map<string, number>();
  for (const row of entries) {
    const group = groupOf.get(row.employee_id);
    if (!group) continue;
    if (row.mission_id && shared.has(row.mission_id)) { const key = `${group}|${row.mission_id}`; best.set(key, Math.max(best.get(key) ?? 0, row.points ?? 0)); continue; }
    if (row.kind === "misi") add(group, "misi", row.points);
    else if (row.kind === "momen" || row.kind === "gratitude") add(group, "momen", row.points);
    else if (row.kind === "karbon") add(group, "karbon", row.points);
  }
  for (const [key, points] of best) add(key.split("|")[0], "misi", points);

  // Karaoke Battle: the scores saved per performance (src/lib/main-wam/karaoke.ts, karaokePoints).
  const karaokeSettings = { includeStandings: karaokeState[0]?.include_standings !== false, bodWeight: Number(karaokeState[0]?.bod_weight_pct ?? 60) };
  for (const [group, points] of karaokePoints(karaokeVotes, karaokeSettings)) add(group, "karaoke", points);

  const bySource: Record<string, keyof GroupScores> = { gts: "gts", bingo: "bingo", karaoke: "karaoke", wahana: "wahana", misi: "misi" };
  for (const row of adjustments) add(row.group_id, bySource[row.source] ?? "adjustment", row.points);

  return groups.map(group => ({
    id: group.id, number: group.number, name: group.name,
    members: group.members.map(member => {
      const person = people.get(member.employeeId);
      return { id: member.employeeId, name: person?.name ?? "Peserta", department: person?.department ?? "" };
    }),
    scores: scores.get(group.id) ?? { ...EMPTY_SCORES },
  }));
}

/** Every kelompok with its points, in kelompok order (sort with sortStandings). Once per request. */
export const groupStandings = cache(standingsUncached);
