import "server-only";
import { cache } from "react";
import { demoSample } from "@/lib/main-wam/demo-sample";
import { groupPointsOf, groupShares, missionItems, summarize, withGroupProofs, type MisiView, type MissionSummary } from "@/lib/main-wam/misi/missions";
import { myPlace, rankPeople, type RankPerson, type RankRow } from "@/lib/main-wam/misi/rank";
import { COMPLETION_COLUMNS, COMPLETION_COLUMNS_BASE, completionFromRow, MISSION_COLUMNS, MISSION_COLUMNS_BASE, MISSION_COLUMNS_RULES, MISSION_COLUMNS_SCOPE, MISSION_COLUMNS_SCOPE_NO_DETECT, missionFromRow, SETTINGS_COLUMNS, settingsFromRow } from "@/lib/main-wam/misi/rows";
import { sampleBoard, sampleCompletions, sampleFromPhotos, sampleMissions, sampleTaggedIn } from "@/lib/main-wam/misi/sample";
import { DEFAULT_MISSION_SETTINGS, MISSIONS_MIGRATION, type MissionSettings, type MwCompletion, type MwMission } from "@/lib/main-wam/misi/types";
import type { MainWamViewer, MwSession } from "@/lib/main-wam/types";
import { isSupabaseConfigured } from "../../config";
import { databaseError } from "../../http";
import { createPrivilegedClient } from "../../supabase/admin";
import { demoOn } from "../demo";
import { mwMissing, type DbError, type Read } from "../errors";
import type { MainWamContext } from "../gate";
import { mainWamAttendees, mainWamPeople } from "../people";
import { allSessions } from "../read";
import { fromMyPhotos } from "./deteksi";
import { taggedInOf } from "./tags";

/*
 * Misi's readers (docs/main-wam/KONTRAK.md §13): the missions, a person's completions, the points as a
 * ledger's sum, and the Peringkat. Before migration 202611260001 every reader answers empty with
 * `migrated: false` (the screens say "menunggu pembaruan sistem"). Mode demo: while there is no
 * mission in the table at all, the prototype's five missions and 118 made-up people stand in.
 */

const db = () => createPrivilegedClient();
const settle = <T,>(error: DbError | null, empty: T): Read<T> | null => {
  if (!error) return null;
  if (mwMissing(error)) { console.warn(`main-wam: menunggu migrasi ${MISSIONS_MIGRATION}`); return { data: empty, migrated: false }; }
  return databaseError({ message: error.message ?? "", code: error.code });
};
const notConfigured = <T,>(empty: T): Read<T> | null => (isSupabaseConfigured() ? null : { data: empty, migrated: false });

export const missionSettings = cache(async (): Promise<MissionSettings> => {
  if (!isSupabaseConfigured()) return { ...DEFAULT_MISSION_SETTINGS };
  const { data, error } = await db().from("mw_mission_settings").select(SETTINGS_COLUMNS).limit(1).maybeSingle();
  if (error) { if (mwMissing(error)) return { ...DEFAULT_MISSION_SETTINGS }; databaseError({ message: error.message ?? "", code: error.code }); }
  return settingsFromRow(data as Record<string, unknown> | null);
});

/** Every mission, active or not, in the admin's order (the caller filters for participants). */
export const allMissions = cache(async (): Promise<Read<MwMission[]>> => {
  const early = notConfigured<MwMission[]>([]);
  if (early) return early;
  const read = (columns: string) => db().from("mw_missions").select(columns).order("sort").order("created_at").limit(300);
  let { data, error } = await read(MISSION_COLUMNS_SCOPE);
  // The scope without auto_detect (migration 202611300003 not run yet): kelompok missions must stay kelompok.
  if (error && mwMissing(error)) ({ data, error } = await read(MISSION_COLUMNS_SCOPE_NO_DETECT));
  // Before migration 202612190002 there is no `scope` column (every mission is the person's own).
  if (error && mwMissing(error)) ({ data, error } = await read(MISSION_COLUMNS));
  // Before migration 202611300003 there is no `auto_detect` column, before 202611300001 no `rules` column: read the older columns (the rules come from them).
  if (error && mwMissing(error)) ({ data, error } = await read(MISSION_COLUMNS_RULES));
  if (error && mwMissing(error)) ({ data, error } = await read(MISSION_COLUMNS_BASE));
  return settle(error, [] as MwMission[]) ?? { data: ((data ?? []) as unknown as Record<string, unknown>[]).map(row => missionFromRow(row)), migrated: true };
});

/** One person's completions (a few rows). */
export async function completionsOf(employeeId: string): Promise<Read<MwCompletion[]>> {
  const early = notConfigured<MwCompletion[]>([]);
  if (early) return early;
  const read = (columns: string) => db().from("mw_mission_completions").select(columns).eq("employee_id", employeeId).limit(500);
  let { data, error } = await read(COMPLETION_COLUMNS);
  if (error && mwMissing(error)) ({ data, error } = await read(COMPLETION_COLUMNS_BASE));
  return settle(error, [] as MwCompletion[]) ?? { data: ((data ?? []) as unknown as Record<string, unknown>[]).map(row => completionFromRow(row)), migrated: true };
}

/**
 * The proofs of the person's groupmates for the kelompok missions (not the person's own): a kelompok
 * mission is done, waiting or turned down for everyone in the kelompok at once.
 */
/** The members of one kelompok (employee ids); none when the list cannot be read. */
export async function groupMemberIds(groupId: string): Promise<string[]> {
  if (!isSupabaseConfigured()) return [];
  const members = await db().from("mw_group_members").select("employee_id").eq("group_id", groupId);
  if (members.error) return [];
  return ((members.data ?? []) as { employee_id: string }[]).map(row => row.employee_id);
}

export async function groupmateCompletions(groupId: string, viewerId: string, missionIds: readonly string[], members?: Promise<string[]>): Promise<MwCompletion[]> {
  if (!missionIds.length || !isSupabaseConfigured()) return [];
  const others = (await (members ?? groupMemberIds(groupId))).filter(id => id !== viewerId);
  if (!others.length) return [];
  const { data, error } = await db().from("mw_mission_completions").select(COMPLETION_COLUMNS).in("employee_id", others).in("mission_id", [...missionIds]).limit(2000);
  if (error) return [];
  return ((data ?? []) as unknown as Record<string, unknown>[]).map(row => completionFromRow(row));
}

/** One person's points: all personal points, missions done, and the points of those Misi mandiri. */
export type PersonPoints = { points: number; missions: number; misiPoints: number; groupShare: number };

/**
 * Personal points and missions done per person: the ledger's sum, without the Misi kelompok rows,
 * plus the person's even share of their kelompok's Misi kelompok points (groupShares). The groupmate
 * who sent the proof gets the same share as everyone else in the kelompok.
 */
export async function pointTotals(): Promise<Read<Map<string, PersonPoints>>> {
  const out = new Map<string, PersonPoints>();
  const early = notConfigured(out);
  if (early) return early;
  const missions = await allMissions();
  const shared = new Set(missions.data.filter(mission => mission.scope === "kelompok").map(mission => mission.id));
  // Read beside the ledger, not after it; it never rejects (a failure is in `error`).
  const membersRead = shared.size ? Promise.resolve(db().from("mw_group_members").select("employee_id,group_id").limit(5000)) : null;
  const sharedEntries: { employeeId: string; points: number; missionId: string | null }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db().from("mw_point_entries").select("id,employee_id,points,kind,mission_id").order("id").range(from, from + 999);
    const failed = settle(error, out);
    if (failed) return failed;
    for (const row of (data ?? []) as { employee_id: string; points: number; kind: string; mission_id: string | null }[]) {
      if (row.mission_id && shared.has(row.mission_id)) { sharedEntries.push({ employeeId: row.employee_id, points: row.points ?? 0, missionId: row.mission_id }); continue; }
      const sum = out.get(row.employee_id) ?? { points: 0, missions: 0, misiPoints: 0, groupShare: 0 };
      sum.points += row.points ?? 0;
      if (row.kind === "misi") { sum.missions += 1; sum.misiPoints += row.points ?? 0; }
      out.set(row.employee_id, sum);
    }
    if ((data?.length ?? 0) < 1000) break;
  }
  // A Misi kelompok reaches the members' personal points as an even share of the kelompok's sum.
  if (sharedEntries.length && membersRead) {
    const members = await membersRead;
    if (!members.error) {
      const list = ((members.data ?? []) as { employee_id: string; group_id: string }[]).map(row => ({ employeeId: row.employee_id, groupId: row.group_id }));
      for (const [id, share] of groupShares(sharedEntries, shared, list)) {
        const sum = out.get(id) ?? { points: 0, missions: 0, misiPoints: 0, groupShare: 0 };
        sum.points += share;
        sum.groupShare += share;
        out.set(id, sum);
      }
    }
  }
  return { data: out, migrated: true };
}

/** Everyone of the event, with their points: the Peringkat's people (BOD are not ranked, KONTRAK §3). */
export async function rankPool(totals: ReadonlyMap<string, { points: number; missions: number }>, reading = { pool: mainWamAttendees(), people: mainWamPeople() }): Promise<RankPerson[]> {
  const [attendees, people] = await Promise.all([reading.pool, reading.people]);
  return attendees.flatMap(id => {
    const person = people.get(id);
    if (!person) return [];
    const sum = totals.get(id);
    return [{ id, name: person.name, department: person.department, points: sum?.points ?? 0, missions: sum?.missions ?? 0 }];
  });
}

/**
 * sesi missions that are credited from absen: a person who has checked in at the mission's session
 * and has no completion yet is credited now (approved, source absen). Quiet and repeatable: a race
 * with another request keeps one row (unique per person and mission).
 */
export async function creditFromAbsen(employeeId: string, missions: readonly MwMission[], completions: readonly MwCompletion[]): Promise<MwCompletion[]> {
  const done = new Set(completions.map(completion => completion.missionId));
  const wanted = missions.filter(mission => mission.active && mission.kind === "sesi" && mission.credit === "absen" && mission.sessionId && !done.has(mission.id));
  if (!wanted.length) return [];
  const { data, error } = await db().from("mw_attendance").select("session_id").eq("employee_id", employeeId).in("session_id", wanted.map(mission => mission.sessionId as string));
  if (error) return [];
  const attended = new Set((data ?? []).map(row => row.session_id as string));
  const rows = wanted.filter(mission => attended.has(mission.sessionId as string)).map(mission => ({ mission_id: mission.id, employee_id: employeeId, source: "absen", status: "disetujui" }));
  if (!rows.length) return [];
  const saved = await db().from("mw_mission_completions").upsert(rows, { onConflict: "mission_id,employee_id", ignoreDuplicates: true }).select(COMPLETION_COLUMNS);
  if (saved.error) return [];
  return (saved.data ?? []).map(row => completionFromRow(row));
}

export type MisiData = MisiView & { settings: MissionSettings };

/** Everything Beranda's card and the Misi page show for one person. */
export async function loadMisi(context: MainWamContext, now: Date): Promise<MisiData> {
  const { viewer } = context;
  // What needs nothing else is asked at once; the rest follows what it needs, not whatever happens to stand above it.
  const reading = { own: completionsOf(viewer.id), taggedIn: taggedInOf(viewer.id).catch(() => []), pool: mainWamAttendees(), people: mainWamPeople() };
  for (const early of [reading.own, reading.pool, reading.people]) early.catch(() => undefined);
  const [settings, missions, { data: sessions }] = await Promise.all([missionSettings(), allMissions(), allSessions()]);
  if (!missions.migrated) return empty(false, settings);
  if (!missions.data.length) {
    if (!(await demoOn())) return empty(true, settings);
    return demoData(viewer, sessions, settings, now);
  }
  const owning = reading.own.then(async first => [...first.data, ...await creditFromAbsen(viewer.id, missions.data, first.data)]);
  // The ledger only after the credit from absen: a completion made there brings its points.
  const counting = owning.then(async () => {
    const totals = await pointTotals();
    return { totals, board: rankPeople(await rankPool(totals.data, reading), viewer.id) };
  });
  // The Kelompok tab ranks the kelompok among the kelompok (by Misi points), never the person among everyone.
  const placing = settings.leaderboardOpen && viewer.group ? owning.then(() => groupPlaceOf(viewer.group!.id)).catch(() => null) : null;
  const shared = missions.data.filter(mission => mission.scope === "kelompok").map(mission => mission.id);
  const membering = viewer.group ? groupMemberIds(viewer.group.id) : Promise.resolve([] as string[]);
  const [own, { totals, board }, groupmates, people, memberIds] = await Promise.all([
    owning, counting,
    viewer.group ? groupmateCompletions(viewer.group.id, viewer.id, shared, membering) : ([] as MwCompletion[]),
    viewer.group ? reading.people : new Map<string, { name: string }>(),
    membering,
  ]);
  const completions = withGroupProofs(own, groupmates, missions.data, viewer.id, id => people.get(id)?.name ?? "Anggota kelompok");
  const items = missionItems(missions.data, completions, { sessions, settings, now });
  const [mine, groupPlace, taggedIn] = await Promise.all([fromMyPhotos(context, items).catch(() => ({ auto: false, saved: false, list: [] })), placing, reading.taggedIn]);
  return {
    migrated: true, sample: false, group: viewer.group ? { number: viewer.group.number, name: viewer.group.name } : null,
    // The kelompok's points: its Misi kelompok, plus the average of its members' Misi mandiri (which stay theirs in full).
    groupPoints: viewer.group ? groupPointsOf(items, memberIds.map(id => totals.data.get(id)?.misiPoints ?? 0)) : null,
    ...(viewer.group && memberIds.length ? { memberCount: memberIds.length } : {}), misiPoints: totals.data.get(viewer.id)?.misiPoints ?? 0,
    items, summary: summarize(items), points: totals.data.get(viewer.id)?.points ?? 0, groupShare: totals.data.get(viewer.id)?.groupShare ?? 0, taggedIn,
    fromPhotos: mine.list, autoDetect: mine.auto, autoDetectSaved: mine.saved,
    // While the Peringkat is closed nobody learns their place, not even from the API.
    place: settings.leaderboardOpen ? placeOf(board) : null, groupPlace, leaderboardOpen: settings.leaderboardOpen, settings,
  };
}

/** A kelompok's place by Misi points: 1 + the kelompok with more (ties share a place). Imported late: klasemen reads this file. */
async function groupPlaceOf(groupId: string): Promise<{ rank: number; of: number } | null> {
  const { groupStandings } = await import("../klasemen");
  const groups = await groupStandings();
  const mine = groups.find(group => group.id === groupId);
  if (!mine) return null;
  return { rank: 1 + groups.filter(group => group.scores.misi > mine.scores.misi).length, of: groups.length };
}

const placeOf = (board: readonly RankRow[]) => { const place = myPlace(board); return place ? { rank: place.rank, of: place.of } : null; };
const emptySummary: MissionSummary = { total: 0, done: 0, pending: 0, availablePoints: 0, earnedPoints: 0 };
const empty = (migrated: boolean, settings: MissionSettings): MisiData => ({ migrated, sample: false, items: [], summary: emptySummary, points: 0, place: null, leaderboardOpen: settings.leaderboardOpen, taggedIn: [], settings });

function demoData(viewer: MainWamViewer, sessions: readonly Pick<MwSession, "id" | "title">[], settings: MissionSettings, now: Date): MisiData {
  const missions = demoSample(sampleMissions, now);
  const items = missionItems(missions, sampleCompletions(viewer.id), { sessions, settings, now });
  const board = rankPeople(sampleBoard(viewer.id, viewer.name), viewer.id);
  const mine = board.find(row => row.me);
  return {
    migrated: true, sample: true, items, summary: summarize(items), points: mine?.points ?? 0,
    place: settings.leaderboardOpen ? placeOf(board) : null, leaderboardOpen: settings.leaderboardOpen,
    taggedIn: sampleTaggedIn, fromPhotos: sampleFromPhotos(items), autoDetect: true, autoDetectSaved: true, settings,
  };
}

/** The Peringkat for one person: every row, and whether it is open. Sample while Mode demo stands in. */
export async function loadLeaderboard(context: MainWamContext): Promise<{ migrated: boolean; open: boolean; rows: RankRow[] }> {
  const { viewer } = context;
  const [settings, missions] = await Promise.all([missionSettings(), allMissions()]);
  if (!missions.migrated) return { migrated: false, open: false, rows: [] };
  if (!missions.data.length) {
    if (await demoOn()) {
      return {
        migrated: true,
        open: settings.leaderboardOpen,
        rows: settings.leaderboardOpen ? rankPeople(sampleBoard(viewer.id, viewer.name), viewer.id) : [],
      };
    }
    return { migrated: true, open: settings.leaderboardOpen, rows: [] };
  }
  if (!settings.leaderboardOpen) return { migrated: true, open: false, rows: [] };
  const totals = await pointTotals();
  return { migrated: true, open: true, rows: rankPeople(await rankPool(totals.data), viewer.id) };
}

