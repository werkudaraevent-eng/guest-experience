import { z } from "zod";
import { distanceMeters, judgePosition, validLatLng, type LatLng } from "./misi/geo";
import { nearestPlace, type KnownPoint } from "./momen/place";
import { clock, dayAt } from "./panitia/format";
import { wibDate, wibTime } from "./rundown";

/*
 * Titik kumpul (owner, 2 Jan 2027): panitia turns a place on in Monitoring; while it is on, the app reads the phone's position
 * when it is opened or the menu changes, and panitia sees who is there and where the others are. The server judges; what is
 * kept of a person is the time they arrived, or a rounded distance and the name of a known place, never coordinates. Pure.
 */

/** "#absen" on Beranda's address: where the "Absen dibuka" notification goes. GatherWatch then asks for the location at once. */
export const GATHER_HASH = "absen";
export const GATHER_MIGRATION = "202701020010_main_wam_titik_kumpul.sql";

/** How a person stands at the point: there, elsewhere, a reading too coarse to say, not allowed yet, refused, no reading. */
export const GATHER_STATES = ["sampai", "jauh", "kasar", "izin", "ditolak", "gagal"] as const;
export type GatherState = (typeof GATHER_STATES)[number];

export const GATHER_RADII = [100, 200, 300, 500] as const;
export const GATHER_HOURS = [1, 2, 4] as const;
/** A station hall reads 20 to 100 m; a phone that shares only an approximate location reads kilometres. */
export const GATHER_MAX_ACCURACY_M = 150;
/** A point panitia saves from where they stand must be better than what is asked of a participant. */
export const GATHER_SAVE_ACCURACY_M = 60;

const coordinate = { lat: z.number("Lokasi belum dipilih.").min(-90).max(90), lng: z.number("Lokasi belum dipilih.").min(-180).max(180) };
const oneOf = <T extends number>(values: readonly T[], message: string) => z.number(message).refine((value): value is T => (values as readonly number[]).includes(value), message);

const id = z.uuid("Titik tidak dikenali.");
/** What the panitia's screen sends. */
export const gatherActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("simpan"), name: z.string().trim().min(1, "Isi nama titik.").max(60, "Nama paling panjang 60 huruf."), ...coordinate, radiusM: oneOf(GATHER_RADII, "Pilih jarak.") }).strict(),
  z.object({ action: z.literal("hapus"), pointId: id }).strict(),
  z.object({ action: z.literal("aktifkan"), pointId: id, hours: oneOf(GATHER_HOURS, "Pilih lamanya."), notify: z.boolean(), sessionId: z.uuid("Sesi tidak dikenali.").nullable() }).strict(),
  z.object({ action: z.literal("selesai"), runId: id }).strict(),
  /** A trial: gone from the history and from everyone's count. */
  z.object({ action: z.literal("buang"), runId: id }).strict(),
  z.object({ action: z.literal("hadir"), runId: id, employeeId: z.uuid("Orang ini tidak dikenal."), present: z.boolean() }).strict(),
]);
export type GatherAction = z.infer<typeof gatherActionSchema>;

/** What a participant's phone sends: a position, or why there is none. */
export const gatherPingSchema = z.union([
  z.object({ run: id, position: z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180), accuracy: z.number().min(0).max(100_000) }).strict() }).strict(),
  z.object({ run: id, state: z.enum(["izin", "ditolak", "gagal"]) }).strict(),
]);
export type GatherPing = z.infer<typeof gatherPingSchema>;
/** `open` false: panitia has finished the point, the phone stops reading. `state` and `distanceM` are this person's own; `at`: when they were recorded. */
export type GatherAnswer = { open: boolean; arrived: boolean; state?: GatherState; distanceM?: number | null; at?: string | null };
/** What the person's own screens say of a run (the session it belongs to, Beranda): open and not recorded yet, or recorded. Never that they were missing. */
export type MyGather = { sessionId: string | null; name: string; open: boolean; arrivedAt: string | null };

/** The open point as a participant's phone knows it: no coordinates. Null: nothing to do for this person. */
export type GatherNotice = { run: string; name: string } | null;

export type GatherPoint = { id: string; name: string; lat: number; lng: number; radiusM: number };
export type GatherRun = { id: string; pointId: string; name: string; radiusM: number; openedAt: string; closesAt: string; closedAt: string | null; open: boolean; /** The session it was turned on for. */ session: string | null };
export type GatherRow = {
  id: string; name: string; department: string; photo: string | null;
  /** Null: the app was not opened since the point was turned on. */
  state: GatherState | null;
  arrivedAt: string | null; method: "lokasi" | "manual" | null;
  distanceM: number | null; near: string | null; seenAt: string | null;
};
export type GatherBoard = {
  migrated: boolean;
  /** The run on screen: the open one, or the one asked for. */
  run: GatherRun | null;
  rows: GatherRow[];
  points: GatherPoint[];
  history: GatherRun[];
  /** Today's sessions, to turn a point on for. */
  sessions: GatherSession[];
};
export type GatherSession = { id: string; title: string; startsAt: string; endsAt: string | null };

/** One person over every finished run (panitia only). */
export type GatherPersonHistory = { id: string; name: string; department: string; photo: string | null; arrived: number; marks: (GatherRow & { runId: string })[] };
export type GatherHistory = { migrated: boolean; runs: GatherRun[]; people: GatherPersonHistory[] };

/** 50 m steps under a kilometre, 100 m above: enough to know where, too coarse to follow someone. */
export const roundDistance = (metres: number) => { const step = metres < 1000 ? 50 : 100; return Math.max(step, Math.round(metres / step) * step); };
export const distanceText = (metres: number) => (metres < 1000 ? `${metres} m` : `${(metres / 1000).toFixed(1).replace(".", ",")} km`);

/** What one reading says. A coarse one still counts as elsewhere when even its near edge is outside the circle. */
export function judgeGather(fix: LatLng & { accuracy: number }, point: LatLng & { radiusM: number }, known: readonly KnownPoint[], now: Date): { state: GatherState; distanceM: number | null; near: string | null } {
  const none = (state: GatherState) => ({ state, distanceM: null, near: null });
  if (!validLatLng(fix)) return none("gagal");
  const verdict = judgePosition({ fix: { ...fix, at: null }, target: point, radiusM: point.radiusM, maxAccuracyM: GATHER_MAX_ACCURACY_M, now });
  if (verdict.ok) return none("sampai");
  const metres = distanceMeters(fix, point);
  if (verdict.reason === "tidak-akurat" && metres - fix.accuracy <= point.radiusM) return none("kasar");
  const sharp = fix.accuracy <= GATHER_MAX_ACCURACY_M;
  return { state: "jauh", distanceM: roundDistance(metres), near: sharp ? nearestPlace({ lat: fix.latitude, lng: fix.longitude }, known) : null };
}

const byName = (a: GatherRow, b: GatherRow) => a.name.localeCompare(b.name, "id");
export const arrivedRows = (rows: readonly GatherRow[]) => rows.filter(row => row.arrivedAt).sort((a, b) => Date.parse(b.arrivedAt!) - Date.parse(a.arrivedAt!) || byName(a, b));

/** Who is not there yet, by where they are: each known place (most people first), elsewhere (nearest first), position unknown, app not opened. */
export function awaySections(rows: readonly GatherRow[]): { key: string; title: string; rows: GatherRow[] }[] {
  const away = rows.filter(row => !row.arrivedAt);
  const places = new Map<string, GatherRow[]>();
  for (const row of away) if (row.state === "jauh" && row.near) places.set(row.near, [...(places.get(row.near) ?? []), row]);
  const nearest = (a: GatherRow, b: GatherRow) => (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity) || byName(a, b);
  return [
    ...[...places].sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b, "id")).map(([name, list]) => ({ key: `di:${name}`, title: `Dekat ${name}`, rows: list.sort(byName) })),
    { key: "lain", title: "Di tempat lain", rows: away.filter(row => row.state === "jauh" && !row.near).sort(nearest) },
    { key: "tanpa", title: "Lokasi belum terbaca", rows: away.filter(row => row.state && row.state !== "jauh").sort(byName) },
    { key: "belum", title: "Belum membuka aplikasi", rows: away.filter(row => !row.state).sort(byName) },
  ].filter(section => section.rows.length > 0);
}

const WHY: Record<Exclude<GatherState, "sampai" | "jauh">, string> = {
  kasar: "Lokasi kurang akurat", izin: "Belum mengizinkan lokasi", ditolak: "Izin lokasi ditolak", gagal: "GPS tidak terbaca",
};
/** The line under a name. */
export function gatherLine(row: GatherRow): string {
  if (row.arrivedAt) return `${clock(row.arrivedAt)}, ${row.method === "manual" ? "dicatat panitia" : "dari lokasi HP"}`;
  if (!row.state || row.state === "sampai") return row.department;
  const at = row.seenAt ? `, jam ${clock(row.seenAt)}` : "";
  return row.state === "jauh" ? `${row.distanceM === null ? "Di luar titik" : `${distanceText(row.distanceM)} dari titik`}${at}` : `${WHY[row.state]}${at}`;
}

/** The session a point is most likely turned on for: the one running, else the next one today; null when today has none left. */
export function likelySession(sessions: readonly GatherSession[], now: Date): string | null {
  const at = now.getTime();
  const sorted = [...sessions].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const running = sorted.filter(item => Date.parse(item.startsAt) <= at && item.endsAt !== null && Date.parse(item.endsAt) > at).at(-1);
  return (running ?? sorted.find(item => Date.parse(item.startsAt) > at))?.id ?? null;
}
export const sessionsToday = (sessions: readonly GatherSession[], now: Date) => sessions.filter(item => wibDate(item.startsAt) === wibDate(now.toISOString()));
export const sessionLabel = (session: GatherSession) => `${wibTime(session.startsAt).replace(":", ".")} ${session.title}`;

/** Of my runs, the one a screen speaks of: one that is open and waits for me, else the last I was recorded in. `sessionId` undefined: a screen without a session. */
export function gatherFor(mine: readonly MyGather[], sessionId?: string): MyGather | null {
  const fits = (item: MyGather) => sessionId === undefined || item.sessionId === null || item.sessionId === sessionId;
  return mine.find(item => item.open && !item.arrivedAt) ?? mine.find(item => item.arrivedAt && fits(item)) ?? null;
}

/** Everyone's history, who was recorded least first. A row that is missing says the app was not opened. */
export function gatherHistory(runs: readonly GatherRun[], people: readonly Pick<GatherRow, "id" | "name" | "department" | "photo">[], rows: readonly { runId: string; personId: string; row: Pick<GatherRow, "state" | "arrivedAt" | "method" | "distanceM" | "near" | "seenAt"> }[]): GatherPersonHistory[] {
  const said = new Map(rows.map(item => [`${item.runId}:${item.personId}`, item.row]));
  const nothing = { state: null, arrivedAt: null, method: null, distanceM: null, near: null, seenAt: null };
  return people.map(person => {
    const marks = runs.map(run => ({ ...person, ...(said.get(`${run.id}:${person.id}`) ?? nothing), runId: run.id }));
    return { ...person, arrived: marks.filter(mark => mark.arrivedAt).length, marks };
  }).sort((a, b) => a.arrived - b.arrived || a.name.localeCompare(b.name, "id"));
}
/** The line of one run in a person's history. */
export const historyLine = (row: GatherRow) => (row.arrivedAt || row.state ? gatherLine(row) : "Tidak membuka aplikasi");
export const runWhen = (run: GatherRun) => [run.session, dayAt(run.openedAt)].filter(Boolean).join(" · ");
