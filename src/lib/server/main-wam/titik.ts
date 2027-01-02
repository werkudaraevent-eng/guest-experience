import "server-only";
import { cache } from "react";
import { sampleOnlyFor } from "@/lib/main-wam/demo";
import type { KnownPoint } from "@/lib/main-wam/momen/place";
import { HOTEL_DEFAULT } from "@/lib/main-wam/peta/geo";
import { GATHER_MIGRATION, judgeGather, type GatherAction, type GatherAnswer, type GatherBoard, type GatherNotice, type GatherPing, type GatherPoint, type GatherRow, type GatherRun, type GatherState } from "@/lib/main-wam/titik";
import type { MainWamViewer } from "@/lib/main-wam/types";
import { mainWamPath } from "@/lib/routes";
import { isSupabaseConfigured, ServiceError } from "../config";
import { createPrivilegedClient } from "../supabase/admin";
import { mwFail, mwMissing, type DbError } from "./errors";
import type { MainWamContext } from "./gate";
import { allMissions } from "./misi/read";
import { trySendMainWamNote } from "./notes";
import { mainWamAttendees, mainWamPeople } from "./people";
import { sharedScheduleVersion } from "./peserta/version";
import { shownCenterRow, shownPlaceRows } from "./peta/store";
import { openGather } from "./titik-buka";

/*
 * Titik kumpul on the server (rules: src/lib/main-wam/titik.ts; KONTRAK, Titik kumpul). The people expected are the ones of
 * every absen (mainWamAttendees: everyone but BOD). A phone is told only the point's name; its position is judged here and
 * dropped: no coordinates are written or logged.
 */

const db = () => createPrivilegedClient();
const fail = (error: DbError): never => mwFail(error, GATHER_MIGRATION);
const HISTORY = 8;

type PointRow = { id: string; name: string; lat: number; lng: number; radius_m: number };
type RunRow = { id: string; point_id: string; opened_at: string; closes_at: string; closed_at: string | null; mw_gather_points: PointRow | PointRow[] | null };
const RUN_COLUMNS = "id,point_id,opened_at,closes_at,closed_at,mw_gather_points(id,name,lat,lng,radius_m)";
const pointOf = (row: RunRow) => (Array.isArray(row.mw_gather_points) ? row.mw_gather_points[0] : row.mw_gather_points);
const pointFromRow = (row: PointRow): GatherPoint => ({ id: row.id, name: row.name, lat: row.lat, lng: row.lng, radiusM: row.radius_m });
const runFromRow = (row: RunRow, now: Date): GatherRun => {
  const point = pointOf(row);
  return { id: row.id, pointId: row.point_id, name: point?.name ?? "Titik", radiusM: point?.radius_m ?? 0, openedAt: row.opened_at, closesAt: row.closes_at, closedAt: row.closed_at, open: !row.closed_at && Date.parse(row.closes_at) > now.getTime() };
};

/* ── The participant's phone ──────────────────────────────────────────────────────────────────── */

const isExpected = (viewer: Pick<MainWamViewer, "roles" | "demo">) => !viewer.roles.includes("bod") && !viewer.demo?.simulated;

/** What this person's app has to do: the open point, or null (none, already there, BOD, drawn as someone else). Never throws: the app opens without it. */
export const gatherNotice = cache(async (viewer: Pick<MainWamViewer, "id" | "roles" | "demo">): Promise<GatherNotice> => {
  if (!isSupabaseConfigured() || !isExpected(viewer)) return null;
  try {
    const open = await openGather();
    if (!open) return null;
    const { data, error } = await db().from("mw_gather_people").select("arrived_at").eq("run_id", open.id).eq("employee_id", viewer.id).maybeSingle();
    if (error || data?.arrived_at) return null;
    return { run: open.id, name: open.name };
  } catch { return null; }
});

/** The places a reading may be named after: the hotel, the map's places, the missions' places. */
export async function knownPoints(): Promise<KnownPoint[]> {
  const [center, places, missions] = await Promise.all([
    shownCenterRow().catch(() => ({ data: null })), shownPlaceRows().catch(() => ({ data: [] })), allMissions().catch(() => ({ data: [] })),
  ]);
  const out = new Map<string, KnownPoint>();
  const add = (name: unknown, lat: unknown, lng: unknown) => {
    if (typeof name !== "string" || !name.trim() || typeof lat !== "number" || typeof lng !== "number") return;
    const key = name.trim().toLowerCase();
    if (!out.has(key)) out.set(key, { name: name.trim().slice(0, 60), lat, lng });
  };
  const hotel = (center.data ?? HOTEL_DEFAULT) as Record<string, unknown>;
  add(hotel.name, hotel.lat, hotel.lng);
  for (const mission of missions.data) add(mission.placeName, mission.latitude, mission.longitude);
  for (const place of places.data as Record<string, unknown>[]) if (place.active !== false) add(place.name, place.lat, place.lng);
  return [...out.values()];
}

/** One answer from a phone. A point that is finished (or not the open one) answers `open: false`. */
export async function saveGatherPing({ viewer }: Pick<MainWamContext, "viewer">, input: GatherPing, now = new Date()): Promise<GatherAnswer> {
  const shut: GatherAnswer = { open: false, arrived: false };
  if (!isExpected(viewer)) return shut;
  let said: { state: GatherState; distanceM: number | null; near: string | null };
  if ("position" in input) {
    const { data, error } = await db().from("mw_gather_runs").select(RUN_COLUMNS).eq("id", input.run).maybeSingle();
    if (error) { if (mwMissing(error)) return shut; fail(error); }
    const row = data as unknown as RunRow | null;
    const point = row && pointOf(row);
    if (!row || !point || !runFromRow(row, now).open) return shut;
    said = judgeGather(input.position, { latitude: point.lat, longitude: point.lng, radiusM: point.radius_m }, await knownPoints(), now);
  } else said = { state: input.state, distanceM: null, near: null };
  const { data: state, error } = await db().rpc("mw_gather_ping", { p_run: input.run, p_employee: viewer.id, p_state: said.state, p_distance: said.distanceM, p_near: said.near });
  if (error) { if (mwMissing(error)) return shut; fail(error); }
  return { open: state !== "tutup", arrived: state === "sampai" };
}

/* ── Panitia ──────────────────────────────────────────────────────────────────────────────────── */

async function rowsOf(runId: string): Promise<GatherRow[]> {
  const [expected, people, { data, error }] = await Promise.all([
    mainWamAttendees(), mainWamPeople(),
    db().from("mw_gather_people").select("employee_id,state,arrived_at,method,distance_m,near,seen_at").eq("run_id", runId).limit(1000),
  ]);
  if (error) fail(error);
  const said = new Map((data ?? []).map(row => [row.employee_id as string, row]));
  // Someone recorded who is no longer on the list still counts.
  return [...new Set([...expected, ...said.keys()])].flatMap(id => {
    const person = people.get(id);
    if (!person) return [];
    const row = said.get(id);
    return [{
      id, name: person.name, department: person.department, photo: person.photo ?? null,
      state: (row?.state as GatherState | undefined) ?? null, arrivedAt: row?.arrived_at ?? null, method: (row?.method as GatherRow["method"] | undefined) ?? null,
      distanceM: row?.distance_m ?? null, near: row?.near ?? null, seenAt: row?.seen_at ?? null,
    }];
  });
}

const EMPTY: GatherBoard = { migrated: true, run: null, rows: [], points: [], history: [] };

/** The panitia's screen: the open run (or the one asked for) with everyone in it, the saved places and the runs before. */
export async function gatherBoard({ viewer }: Pick<MainWamContext, "viewer">, asked?: string, now = new Date()): Promise<GatherBoard> {
  // Mode demo drawn as panitia without being panitia: real people are not theirs to read.
  if (sampleOnlyFor(viewer, "kelola")) return EMPTY;
  if (!isSupabaseConfigured()) return { ...EMPTY, migrated: false };
  const [points, runs] = await Promise.all([
    db().from("mw_gather_points").select("id,name,lat,lng,radius_m").is("removed_at", null).order("created_at", { ascending: false }).limit(30),
    db().from("mw_gather_runs").select(RUN_COLUMNS).order("opened_at", { ascending: false }).limit(HISTORY + 1),
  ]);
  const error = points.error ?? runs.error;
  if (error) { if (mwMissing(error)) return { ...EMPTY, migrated: false }; fail(error); }
  const list = ((runs.data ?? []) as unknown as RunRow[]).map(row => runFromRow(row, now));
  const run = (asked ? list.find(item => item.id === asked) : undefined) ?? list.find(item => item.open) ?? null;
  return { migrated: true, run, rows: run ? await rowsOf(run.id) : [], points: ((points.data ?? []) as PointRow[]).map(pointFromRow), history: list.filter(item => !item.open).slice(0, HISTORY) };
}

async function activate(pointId: string, hours: number, notify: boolean, by: string, now: Date): Promise<string> {
  const { data: point, error: pointError } = await db().from("mw_gather_points").select("id,name").eq("id", pointId).is("removed_at", null).maybeSingle();
  if (pointError) fail(pointError);
  if (!point) throw new ServiceError(404, "Titik ini sudah dihapus. Muat ulang halaman.");
  // One point at a time: the one before it (also one whose time ran out) is finished.
  const { error: closeError } = await db().from("mw_gather_runs").update({ closed_at: now.toISOString() }).is("closed_at", null);
  if (closeError) fail(closeError);
  const { data: run, error } = await db().from("mw_gather_runs")
    .insert({ point_id: pointId, opened_at: now.toISOString(), closes_at: new Date(now.getTime() + hours * 3_600_000).toISOString(), opened_by: by }).select("id").single();
  if (error?.code === "23505") throw new ServiceError(409, "Panitia lain baru saja mengaktifkan titik. Muat ulang halaman.");
  if (error) return fail(error);
  sharedScheduleVersion.clear();
  if (!notify) return `${point.name} aktif.`;
  const count = await trySendMainWamNote({
    kind: "absen", title: `Titik kumpul: ${point.name}`, body: "Buka aplikasi saat kamu sampai. Kehadiranmu tercatat dari lokasi HP.",
    to: { people: await mainWamAttendees(), label: "Peserta" }, link: mainWamPath.home, by, tag: `titik-${run.id}`, pushTtl: hours * 3600,
  });
  return count ? `${point.name} aktif. Notifikasi dikirim ke ${count} orang.` : `${point.name} aktif, tetapi notifikasi belum terkirim.`;
}

async function setPresent(runId: string, employeeId: string, present: boolean, by: string, now: Date): Promise<string> {
  const person = (await mainWamPeople()).get(employeeId);
  if (!person) throw new ServiceError(422, "Orang ini tidak dikenal. Muat ulang halaman.");
  if (!present) {
    // Only what panitia recorded: an arrival read from the phone stays.
    const { data, error } = await db().from("mw_gather_people").delete().eq("run_id", runId).eq("employee_id", employeeId).eq("method", "manual").select("employee_id");
    if (error) fail(error);
    if (!data?.length) throw new ServiceError(409, `${person.name} tercatat dari lokasi HP, jadi tidak bisa dibatalkan.`);
    return `${person.name} kembali ke Belum sampai`;
  }
  const row = { state: "sampai", arrived_at: now.toISOString(), method: "manual", recorded_by: by, distance_m: null, near: null, seen_at: now.toISOString() };
  const { error } = await db().from("mw_gather_people").upsert({ run_id: runId, employee_id: employeeId, ...row }, { onConflict: "run_id,employee_id", ignoreDuplicates: true });
  if (error) { if (error.code === "23503") throw new ServiceError(404, "Titik ini tidak ada lagi. Muat ulang halaman."); fail(error); }
  const { error: updateError } = await db().from("mw_gather_people").update(row).eq("run_id", runId).eq("employee_id", employeeId).is("arrived_at", null);
  if (updateError) fail(updateError);
  return `${person.name} dicatat sampai`;
}

/** One step of the panitia; answers what to say. */
export async function changeGather({ viewer }: Pick<MainWamContext, "viewer">, input: GatherAction, now = new Date()): Promise<string> {
  switch (input.action) {
    case "simpan": {
      const { error } = await db().from("mw_gather_points").insert({ name: input.name, lat: input.lat, lng: input.lng, radius_m: input.radiusM, created_by: viewer.id });
      if (error) fail(error);
      return `${input.name} disimpan.`;
    }
    case "hapus": {
      // Kept for the runs before; only gone from the list.
      const { error } = await db().from("mw_gather_points").update({ removed_at: now.toISOString() }).eq("id", input.pointId);
      if (error) fail(error);
      return "Titik dihapus dari daftar.";
    }
    case "aktifkan": return activate(input.pointId, input.hours, input.notify, viewer.id, now);
    case "selesai": {
      const { error } = await db().from("mw_gather_runs").update({ closed_at: now.toISOString() }).eq("id", input.runId).is("closed_at", null);
      if (error) fail(error);
      sharedScheduleVersion.clear();
      return "Titik selesai. HP peserta berhenti membaca lokasi.";
    }
    case "hadir": return setPresent(input.runId, input.employeeId, input.present, viewer.id, now);
  }
}
