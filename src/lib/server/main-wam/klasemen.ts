import "server-only";
import { cache } from "react";
import type { LockedGroup } from "@/lib/main-wam/award-night";
import { bingoTotal } from "@/lib/main-wam/bingo";
import { freePoints } from "@/lib/main-wam/foto-bebas";
import { karaokeBodWeight, karaokePoints, parseKaraokeCriteria, type KaraokeVoteRow } from "@/lib/main-wam/karaoke";
import type { PracticeGame, Practices } from "@/lib/main-wam/latihan";
import { MANUAL_REASON, olympicsRows } from "@/lib/main-wam/nilai";
import { isWorkshop } from "@/lib/main-wam/spill";
import { EMPTY_SCORES, teamAverage, type GroupScores, type GroupStanding } from "@/lib/main-wam/klasemen";
import { SAMPLE_GROUPS_V2 } from "@/lib/main-wam/sample-v2";
import { readAllPages } from "../postgrest";
import { sharedRead } from "../shared-read";
import { createPrivilegedClient } from "../supabase/admin";
import { demoOn } from "./demo";
import { mwMissing } from "./errors";
import { allMissions } from "./misi/read";
import { readPractices } from "./latihan";
import { karaokeAnnounced, readKaraokeState, readKaraokeVotes } from "./karaoke";
import { awardState } from "./kunci-skor";
import { readOlympics } from "./nilai";
import { mainWamPeople } from "./people";
import { listGroupsReal } from "./read";
import { voteStandings } from "./vote";

/*
 * The Klasemen kelompok from what is saved (owner, 23 Dec 2026: the screens showed sample numbers; they must
 * start empty). Per kelompok:
 *   gts      its members' Guess the Spot attempts (mw_gts_attempts.points) averaged over all its members (teamAverage)
 *   bingo    the points of every Night Bingo cell it has an approved ("sah") photo for, once per cell, plus the bonus
 *            of every line and of the full board (bingoTotal), and its sah photos of rides outside the board (freePoints)
 *   wahana   the points of every ride it has an approved ("sah") photo for, once per ride, and those outside the list
 *   misi     its Misi kelompok in full (the highest entry per mission) plus the average of its members' Misi mandiri
 *   momen    the average of its members' Momen posts, Instan, gratitude bonuses, reactions and comments; karbon: of their Jejak karbon
 *   karaoke  per performance: the average of every vote (its scores by the criteria's share), a BOD's counting the same,
 *            or the audience's and the BOD's average mixed by the BOD weight of mw_karaoke_state when Admin set one,
 *            x 10; nothing with "Ikut klasemen" off (karaokePoints). groupStandings, which the app shows, leaves it out until
 *            the podium was told on the stage screen, so no phone knows the ranking first (owner, 29 Dec 2026)
 *   vote     every closed vote set to count ("Masuk Klasemen"): its result out of 5, at most 1,000 (voteStandings)
 *   olympics WAM Olympics: the points of juara umum 1 to 3, once every sport has its juara (olympicsRows)
 *   Nilai manual (nilai.ts) stands in for that count, or for the vote of the Workshop, as long as it is filled in
 *   each game also takes the panitia's adjustments of its source; "lain" goes to adjustment
 * A game in practice (latihan.ts) counts as 0 until its practice is wiped; its adjustments and manual points stay.
 * A table that is not there yet, or a read that fails, counts as 0: the Klasemen never breaks a screen.
 * Once Admin locks the scores (kunci-skor.ts), groupStandings answers the ones kept then; only liveStandings goes on counting.
 * Mode demo with no kelompok saved shows the sample kelompok (the only place the sample numbers remain).
 */

const db = () => createPrivilegedClient();
type EntryRow = { employee_id: string; points: number | null; kind: string; mission_id: string | null };

/** `missed` is called when a read failed and counted as 0. A table that waits for its migration is not a failure: it is empty. */
async function standingsUncached(room: boolean, missed: () => void = () => {}, withPractice = false): Promise<GroupStanding[]> {
  // Asked for before anything else is read: what a game holds during its practice is no kelompok's points.
  const practices = withPractice ? {} : readPractices();
  const or = <T,>(value: T) => () => { missed(); return value; };
  const rows = async <T,>(query: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> => {
    try { const { data, error } = await query; if (error && !mwMissing(error)) missed(); return error ? [] : ((data ?? []) as T[]); } catch { missed(); return []; }
  };
  const [{ data: groups }, missions] = await Promise.all([listGroupsReal().catch(or({ data: [] })), allMissions().catch(or({ data: [] as { id: string; scope?: string }[] }))]);
  if (!groups.length) {
    if (!(await demoOn())) return [];
    return SAMPLE_GROUPS_V2.map(group => ({ id: group.id, number: group.number, name: group.name, members: group.members.map(m => ({ id: m.id, name: m.name, department: m.department })), scores: { ...group.scores, vote: 0, momen: 0, karbon: 0, olympics: 0 } }));
  }

  const shared = new Set(missions.data.filter(mission => mission.scope === "kelompok").map(mission => mission.id));
  type Adjustment = { group_id: string; source: string; points: number | null; reason?: string | null };
  const adjusting = rows<Adjustment>(db().from("mw_group_point_adjustments").select("group_id,source,points,reason").limit(20_000));
  const typed = (list: Adjustment[], key: keyof typeof MANUAL_REASON) => list.some(row => row.reason === MANUAL_REASON[key]);
  const [people, gts, bingoCells, bingo, rides, wahana, entries, adjustments, karaokeVotes, karaokeState, votes, olympics, announced, freeSah] = await Promise.all([
    mainWamPeople().catch(or(new Map<string, { name: string; department: string }>())),
    rows<{ group_id: string | null; points: number | null }>(readAllPages<{ group_id: string | null; points: number | null }>((from, to) => db().from("mw_gts_attempts").select("group_id,points").order("id").range(from, to))),
    rows<{ id: string; row_idx: number; col_idx: number; points: number | null }>(db().from("mw_bingo_cells").select("id,row_idx,col_idx,points").order("row_idx").order("col_idx").limit(16)),
    rows<{ group_id: string | null; cell_id: string }>(db().from("mw_bingo_submissions").select("group_id,cell_id").eq("status", "sah").limit(20_000)),
    rows<{ id: string; points: number | null }>(db().from("mw_wahana_rides").select("id,points").limit(500)),
    rows<{ group_id: string | null; ride_id: string }>(db().from("mw_wahana_submissions").select("group_id,ride_id").eq("status", "sah").limit(20_000)),
    rows<EntryRow>(readAllPages<EntryRow>((from, to) => db().from("mw_point_entries").select("employee_id,points,kind,mission_id").order("id").range(from, to))),
    adjusting,
    rows<KaraokeVoteRow>(readKaraokeVotes()),
    readKaraokeState("include_standings,bod_weight_pct").then(({ data }) => data, or(null)),
    adjusting.then(list => voteStandings(groups, new Date(), typed(list, "workshop") ? isWorkshop : undefined)).catch(or(new Map<string, number>())),
    readOlympics().catch(or(null)),
    room ? karaokeAnnounced().catch(or(false)) : true,
    rows<{ group_id: string; venue: string; ride_key: string }>(db().from("mw_free_photos").select("group_id,venue,ride_key").eq("status", "sah").limit(5_000)),
  ]);

  const groupOf = new Map<string, string>();
  for (const group of groups) for (const member of group.members) groupOf.set(member.employeeId, group.id);
  const scores = new Map<string, GroupScores>(groups.map(group => [group.id, { ...EMPTY_SCORES }]));
  const add = (groupId: string | null | undefined, key: keyof GroupScores, points: number | null | undefined) => {
    const sum = groupId ? scores.get(groupId) : undefined;
    if (sum && points) sum[key] += points;
  };

  const practice: Practices = await practices;
  const real = <T,>(game: PracticeGame, list: T[]): T[] => (practice[game] ? [] : list);

  const gtsTotals = new Map<string, number>();
  for (const row of real("guess-the-spot", gts)) if (row.group_id) gtsTotals.set(row.group_id, (gtsTotals.get(row.group_id) ?? 0) + (row.points ?? 0));
  for (const group of groups) add(group.id, "gts", teamAverage(gtsTotals.get(group.id) ?? 0, group.members.length));
  const sahCells = new Set(real("night-bingo", bingo).map(row => `${row.group_id}|${row.cell_id}`));
  for (const group of groups) add(group.id, "bingo", bingoTotal(bingoCells.map(cell => ({
    row: Number(cell.row_idx), col: Number(cell.col_idx), points: Number(cell.points ?? 0), status: sahCells.has(`${group.id}|${cell.id}`) ? "sah" as const : "kosong" as const,
  }))));
  const ridePoints = new Map(rides.map(ride => [ride.id, ride.points ?? 0]));
  for (const key of new Set(real("wahana", wahana).map(row => `${row.group_id}|${row.ride_id}`))) { const [group, ride] = key.split("|"); add(group, "wahana", ridePoints.get(ride)); }
  for (const group of groups) for (const [venue, key, game] of [["bns", "bingo", "night-bingo"], ["jtp1", "wahana", "wahana"]] as const) {
    add(group.id, key, freePoints(real(game, freeSah).filter(row => row.group_id === group.id && row.venue === venue).map(row => row.ride_key)));
  }

  // A Misi kelompok counts once per kelompok, in full (its highest entry); what the members earn alone counts as their average.
  const best = new Map<string, number>();
  const own = { misi: new Map<string, number>(), momen: new Map<string, number>(), karbon: new Map<string, number>() };
  const addOwn = (sums: Map<string, number>, group: string, points: number | null) => sums.set(group, (sums.get(group) ?? 0) + (points ?? 0));
  for (const row of entries) {
    const group = groupOf.get(row.employee_id);
    if (!group) continue;
    if (row.mission_id && shared.has(row.mission_id)) { const key = `${group}|${row.mission_id}`; best.set(key, Math.max(best.get(key) ?? 0, row.points ?? 0)); continue; }
    if (row.kind === "misi") addOwn(own.misi, group, row.points);
    else if (row.kind === "momen" || row.kind === "gratitude" || row.kind === "interaksi" || row.kind === "instan") addOwn(own.momen, group, row.points);
    else if (row.kind === "karbon") addOwn(own.karbon, group, row.points);
  }
  for (const [key, points] of best) add(key.split("|")[0], "misi", points);
  for (const group of groups) for (const key of ["misi", "momen", "karbon"] as const) add(group.id, key, teamAverage(own[key].get(group.id) ?? 0, group.members.length));

  // Karaoke Night: the scores saved per performance (src/lib/main-wam/karaoke.ts, karaokePoints).
  const karaokeSettings = { includeStandings: karaokeState?.include_standings !== false, bodWeight: karaokeBodWeight(karaokeState?.bod_weight_pct), criteria: parseKaraokeCriteria(karaokeState?.criteria) };
  if (announced) for (const [group, points] of karaokePoints(real("karaoke", karaokeVotes), karaokeSettings)) add(group, "karaoke", points);
  for (const [group, points] of real("vote", [...votes])) add(group, "vote", points);

  if (olympics && !typed(adjustments, "olympics")) for (const row of olympicsRows({ groups, ...olympics })) add(row.id, "olympics", row.points);

  const bySource: Record<string, keyof GroupScores> = { gts: "gts", bingo: "bingo", karaoke: "karaoke", wahana: "wahana", vote: "vote", misi: "misi" };
  for (const row of adjustments) add(row.group_id, row.reason === MANUAL_REASON.olympics ? "olympics" : bySource[row.source] ?? "adjustment", row.points);

  return groups.map(group => ({
    id: group.id, number: group.number, name: group.name,
    members: group.members.map(member => {
      const person = people.get(member.employeeId);
      return { id: member.employeeId, name: person?.name ?? "Peserta", department: person?.department ?? "" };
    }),
    scores: scores.get(group.id) ?? { ...EMPTY_SCORES },
  }));
}

/** The points as they are counted right now, also while the scores are locked (Admin compares the two). */
export const liveStandings = cache(() => standingsUncached(false));

/** The points with those of a practice: for its own recap, which only the penguji and the panitia see. */
export const practiceStandings = cache(() => standingsUncached(true, undefined, true));

/** The locked scores with the members as they are now. */
async function lockedStandings(locked: readonly LockedGroup[]): Promise<GroupStanding[]> {
  const [groups, people] = await Promise.all([
    listGroupsReal().then(({ data }) => data, () => []),
    mainWamPeople().catch(() => new Map<string, { name: string; department: string }>()),
  ]);
  return locked.map(group => ({
    ...group,
    members: (groups.find(item => item.id === group.id)?.members ?? []).map(({ employeeId }) => ({ id: employeeId, name: people.get(employeeId)?.name ?? "Peserta", department: people.get(employeeId)?.department ?? "" })),
  }));
}

/** The count the app shows, the same for everyone: about 20 reads, shared for a few seconds (shared-read.ts). One with a failed read in it is not kept. */
const sharedStandings = sharedRead(() => standingsUncached(true, () => sharedStandings.clear()));

/** Every kelompok with its points, in kelompok order (sort with sortStandings): the locked scores once Admin locked them. Once per request. */
export const groupStandings = cache(async (): Promise<GroupStanding[]> => {
  const { lock } = await awardState();
  return lock ? lockedStandings(lock.snapshot.groups) : sharedStandings();
});
