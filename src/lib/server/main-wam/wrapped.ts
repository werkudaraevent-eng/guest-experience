import "server-only";
import { TAGGED_CAP } from "@/lib/main-wam/momen/tagged";
import { perPersonKg } from "@/lib/main-wam/peserta/carbon";
import { personalCarbonEstimate } from "@/lib/main-wam/peserta/carbon-saya";
import {
  summarizeAttendance, teamPlace, topPhoto, WRAPPED_BOD_VIDEO, type WrappedAttendance, type WrappedData, type WrappedMomen, type WrappedTeam,
} from "@/lib/main-wam/wrapped";
import { createPrivilegedClient } from "../supabase/admin";
import type { MainWamContext } from "./gate";
import { groupStandings } from "./klasemen";
import { pointTotals } from "./misi/read";
import { viewAddress } from "./momen/storage";
import { loadCarbonModel } from "./peserta/carbon";
import { attendanceOf, shownSessions } from "./read";

/*
 * WAM 2026 Wrapped v2 for the person asking, from what is saved. Each part is read on its own and fails soft: a table
 * that is not there yet, a failed read or nothing saved makes that part null (the screen says so), the others still
 * show. Only the person's own numbers and the event's totals leave here, never another person's.
 *   Kehadiran  mw_attendance against the published sessions with Absen; the most lively = the most Momen photos
 *   Momen      their shown photos (mw_photos), the reactions of others on them, the tags on others' photos (mw_photo_tags)
 *   Tim        the Klasemen (groupStandings), Riwayat poin (pointTotals), Jejak karbon (loadCarbonModel)
 */

const db = () => createPrivilegedClient();
const CHUNK = 100;
const chunks = <T,>(list: readonly T[]) => Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, index) => list.slice(index * CHUNK, (index + 1) * CHUNK));

/** A read's rows, or null when it failed (a table not there yet included). */
async function rows<T>(query: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[] | null> {
  try { const { data, error } = await query; return error ? null : ((data ?? []) as T[]); } catch { return null; }
}
async function soft<T>(work: () => Promise<T | null>): Promise<T | null> {
  try { return await work(); } catch { return null; }
}

async function attendancePart(employeeId: string): Promise<WrappedAttendance | null> {
  const [sessions, attended] = await Promise.all([shownSessions(), attendanceOf({ employeeId })]);
  if (!sessions.migrated || !attended.migrated) return null;
  const ids = [...new Set(attended.data.map(row => row.sessionId))];
  // Photos per attended session, for "paling seru" (a failed read leaves it out, the rest still shows).
  const reads = await Promise.all(chunks(ids).map(part => rows<{ session_id: string | null }>(db().from("mw_photos").select("session_id").eq("status", "tampil").in("session_id", part).limit(20_000))));
  const photoSessions = reads.flatMap(read => (read ?? []).map(row => row.session_id));
  return summarizeAttendance(sessions.data, ids, photoSessions);
}

async function momenPart(employeeId: string): Promise<WrappedMomen | null> {
  const own = await rows<{ id: string; session_id: string | null; taken_at: string; file_key: string; thumb_key: string | null }>(
    db().from("mw_photos").select("id,session_id,taken_at,file_key,thumb_key").eq("owner_id", employeeId).eq("status", "tampil").limit(2000));
  if (!own) return null;
  const ownIds = new Set(own.map(photo => photo.id));

  const reactions = new Map<string, number>();
  for (const read of await Promise.all(chunks([...ownIds]).map(part => rows<{ photo_id: string }>(db().from("mw_photo_reactions").select("photo_id").in("photo_id", part).neq("employee_id", employeeId).limit(20_000))))) {
    for (const row of read ?? []) reactions.set(row.photo_id, (reactions.get(row.photo_id) ?? 0) + 1);
  }

  // Ditandai: tags on others' photos that are shown (a failed read counts 0, as the tab would show none).
  const tags = await rows<{ photo_id: string }>(db().from("mw_photo_tags").select("photo_id").eq("employee_id", employeeId).is("removed_at", null).limit(TAGGED_CAP));
  const tagIds = [...new Set((tags ?? []).map(row => row.photo_id))].filter(id => !ownIds.has(id));
  const shown = await Promise.all(chunks(tagIds).map(part => rows<{ id: string }>(db().from("mw_photos").select("id").in("id", part).eq("status", "tampil").neq("owner_id", employeeId))));
  const tagged = shown.reduce((sum, read) => sum + (read?.length ?? 0), 0);

  const best = topPhoto(own.map(photo => ({ ...photo, takenAt: photo.taken_at })), reactions);
  let top: WrappedMomen["top"] = null;
  if (best) {
    const [src, session] = await Promise.all([
      viewAddress(best.file_key, "besar").catch(() => null),
      best.session_id ? shownSessions().then(read => read.data.find(row => row.id === best.session_id)?.title ?? null).catch(() => null) : Promise.resolve(null),
    ]);
    top = { src, reactions: best.reactions, session };
  }
  return { uploaded: own.length, tagged, top };
}

async function teamPart(context: Pick<MainWamContext, "settings" | "viewer">, now: Date): Promise<WrappedTeam | null> {
  const { viewer } = context;
  const [standings, totals, carbon] = await Promise.all([
    soft(() => groupStandings()),
    soft(async () => { const read = await pointTotals(); return read.migrated ? read.data : null; }),
    soft(() => loadCarbonModel(context, now)),
  ]);
  const place = standings ? teamPlace(standings, viewer.id) : { name: null, rank: null, mates: 0 };
  const mine = totals?.get(viewer.id);
  const result = carbon?.data ? personalCarbonEstimate(carbon.data, carbon.answer) : null;
  const overall = carbon?.overall && !carbon.overall.empty ? carbon.overall : null;
  const team: WrappedTeam = {
    ...place,
    points: totals ? mine?.points ?? 0 : null,
    missions: totals ? mine?.missions ?? 0 : null,
    carbonKg: result && !result.empty ? Math.round(result.kg * 10) / 10 : null,
    carbonAverageKg: overall ? perPersonKg(overall.kg, overall.basis.people) : null,
  };
  const nothing = !team.name && team.points === null && team.carbonKg === null && team.carbonAverageKg === null;
  return nothing ? null : team;
}

/** The person's Wrapped; never throws (each part is null when it has nothing to tell). */
export async function loadWrapped(context: Pick<MainWamContext, "settings" | "viewer">, now = new Date()): Promise<WrappedData> {
  const { viewer } = context;
  const [attendance, momen, team] = await Promise.all([
    soft(() => attendancePart(viewer.id)),
    soft(() => momenPart(viewer.id)),
    soft(() => teamPart(context, now)),
  ]);
  return { name: viewer.name, attendance, momen, team, video: WRAPPED_BOD_VIDEO };
}
