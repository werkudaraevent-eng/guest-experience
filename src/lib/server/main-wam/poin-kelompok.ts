import "server-only";
import { FREE_MAX, FREE_POINTS } from "@/lib/main-wam/foto-bebas";
import { gtsGameName, gtsShownLevels } from "@/lib/main-wam/gts";
import { KARAOKE_POINTS_PER_SCORE, karaokeBodWeight } from "@/lib/main-wam/karaoke";
import { moduleOn } from "@/lib/main-wam/modules";
import { bingoSource, rangeOf, trainMax, type TeamPointSources } from "@/lib/main-wam/poin-kelompok";
import { spillHidesVote } from "@/lib/main-wam/spill";
import type { ModuleSwitches, SpillSettings } from "@/lib/main-wam/types";
import { effectiveStatus, VOTE_POINTS_MAX } from "@/lib/main-wam/vote";
import { createPrivilegedClient } from "../supabase/admin";
import { readKaraokeState } from "./karaoke";
import { readPractices } from "./latihan";
import { allMissions } from "./misi/read";
import { readOlympics } from "./nilai";
import { readPointRules } from "./poin";
import { readSessions } from "./vote";

/*
 * The numbers on Poin kelompok, as Admin saved them: the same tables the Klasemen counts from (klasemen.ts). A read that
 * fails leaves its number out; the page explains the rule all the same.
 */

type Row = Record<string, unknown>;
const db = () => createPrivilegedClient();
const rows = async (query: PromiseLike<{ data: unknown; error: unknown }>): Promise<Row[]> => {
  try { const { data, error } = await query; return error ? [] : ((data ?? []) as Row[]); } catch { return []; }
};
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);

async function trainGames(): Promise<TeamPointSources["train"]> {
  const [sessions, slots, colleagues] = await Promise.all([
    rows(db().from("mw_gts_sessions").select("id,title").order("sort").limit(20)),
    rows(db().from("mw_gts_slots").select("session_id,spot_id,points_fast,guess_bonus").limit(500)),
    rows(db().from("mw_gts_spots").select("id").eq("category", "teman").limit(1000)),
  ]);
  const people = new Set(colleagues.map(row => row.id));
  return sessions.flatMap(session => {
    const own = slots.filter(slot => slot.session_id === session.id).map(slot => ({ person: people.has(slot.spot_id), filled: Boolean(slot.spot_id), pointsFast: num(slot.points_fast), guessBonus: num(slot.guess_bonus) }));
    const person = own.some(level => level.person);
    const max = trainMax(person, gtsShownLevels(own, level => level));
    return max > 0 ? [{ title: gtsGameName(String(session.title ?? ""), person), person, max }] : [];
  });
}

/** `spill`: while it is closed, the Workshop's vote is left out here as it is in Vote (spill.ts). */
export async function teamPointSources(modules: ModuleSwitches, spill?: SpillSettings): Promise<TeamPointSources> {
  const now = new Date();
  const [cells, rides, karaoke, votes, missions, { rules }, train, olympics, free, practice] = await Promise.all([
    rows(db().from("mw_bingo_cells").select("row_idx,col_idx,points").limit(16)),
    rows(db().from("mw_wahana_rides").select("points").eq("active", true).limit(500)),
    readKaraokeState("include_standings,bod_weight_pct").then(({ data }) => data, () => null),
    readSessions().then(({ sessions }) => sessions, () => []),
    moduleOn(modules, "misi") ? allMissions().then(({ data }) => data, () => []) : [],
    readPointRules(),
    trainGames(),
    readOlympics().catch(() => null),
    Promise.resolve(db().from("mw_free_photos").select("id").limit(1)).then(({ error }) => !error, () => false),
    // A vote opened in a practice is still under wraps for everyone else.
    readPractices(),
  ]);
  const missionPoints = (team: boolean) => rangeOf(missions.filter(mission => mission.active && (mission.scope === "kelompok") === team).map(mission => mission.points));
  return {
    bingo: bingoSource(cells.map(row => ({ row: Number(row.row_idx), col: Number(row.col_idx), points: num(row.points) }))),
    rides: rangeOf(rides.map(row => num(row.points))),
    free: free ? { points: FREE_POINTS, max: FREE_MAX } : null,
    karaoke: karaoke?.include_standings === false ? null : { max: 100 * KARAOKE_POINTS_PER_SCORE, bodWeight: karaokeBodWeight(karaoke?.bod_weight_pct) },
    votes: votes.filter(session => session.settings.standings && !spillHidesVote({ title: session.title, status: practice.vote ? "menunggu" : effectiveStatus(session, now) }, spill)).map(session => ({ title: session.title, max: VOTE_POINTS_MAX })),
    olympics: olympics?.points[0] ? olympics.points : null,
    missionTeam: missionPoints(true),
    missionOwn: missionPoints(false),
    train,
    momen: rules.momenPoints > 0,
    karbon: moduleOn(modules, "karbon") ? rules.karbonPoints : 0,
  };
}
