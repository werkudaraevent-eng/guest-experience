import type { KnownPoint } from "@/lib/main-wam/momen/place";
import { gatherHistory, type GatherBoard, type GatherHistory, type GatherRow, type GatherRun } from "@/lib/main-wam/titik";

/* Titik kumpul for the previews and its tests: made-up places and people. */

const uuid = (n: number) => `00000000-0000-4000-8070-${String(n).padStart(12, "0")}`;
const at = (time: string) => `2027-01-05T${time}:00+07:00`;
const person = (n: number, name: string, over: Partial<GatherRow> = {}): GatherRow => ({ id: uuid(100 + n), name, department: "Departemen Contoh", photo: null, state: null, arrivedAt: null, method: null, distanceM: null, near: null, seenAt: null, ...over });
const there = (n: number, name: string, time: string, method: "lokasi" | "manual" = "lokasi") => person(n, name, { state: "sampai", arrivedAt: at(time), method, seenAt: at(time) });

const people: GatherRow[] = [
  there(1, "Contoh Satu", "07:02"), there(2, "Contoh Dua", "07:05"), there(3, "Contoh Tiga", "07:06"), there(4, "Contoh Empat", "07:11"), there(5, "Contoh Lima", "07:12", "manual"), there(6, "Contoh Enam", "07:15"),
  person(7, "Contoh Tujuh", { state: "jauh", distanceM: 2100, near: "Hotel Contoh", seenAt: at("07:09") }), person(8, "Contoh Delapan", { state: "jauh", distanceM: 2100, near: "Hotel Contoh", seenAt: at("07:13") }),
  person(9, "Contoh Sembilan", { state: "jauh", distanceM: 650, seenAt: at("07:16") }),
  person(10, "Contoh Sepuluh", { state: "izin", seenAt: at("07:08") }), person(11, "Contoh Sebelas", { state: "kasar", seenAt: at("07:14") }), person(12, "Contoh Duabelas"),
];
const points = [{ id: uuid(1), name: "Stasiun Contoh", lat: -7.5, lng: 112.5, radiusM: 200 }, { id: uuid(2), name: "Lobi hotel", lat: -7.52, lng: 112.5, radiusM: 100 }];
const run = (n: number, point: number, from: string, to: string, open: boolean): GatherRun => ({ id: uuid(n), pointId: points[point].id, name: points[point].name, radiusM: points[point].radiusM, openedAt: at(from), closesAt: at(to), closedAt: open ? null : at(to), open, session: open ? "Kereta Contoh" : null });
const sessions = [{ id: uuid(21), title: "Kereta Contoh", startsAt: at("10:30"), endsAt: at("16:30") }, { id: uuid(22), title: "Makan malam", startsAt: at("17:45"), endsAt: at("18:45") }];

export const gatherKnownSample: KnownPoint[] = [{ name: "Hotel Contoh", lat: -7.52, lng: 112.5 }, { name: "Alun-alun Contoh", lat: -7.53, lng: 112.52 }, { name: "Taman Contoh", lat: -7.54, lng: 112.53 }];
export function gatherSample(kind: "aktif" | "siap" | "kosong"): GatherBoard {
  const history = [run(12, 1, "05:30", "06:30", false)];
  if (kind === "kosong") return { migrated: true, run: null, rows: [], points: [], history: [], sessions };
  return kind === "siap" ? { migrated: true, run: null, rows: [], points, history, sessions } : { migrated: true, run: run(11, 0, "07:00", "09:00", true), rows: people, points, history, sessions };
}

/** Two finished points: the one above and a second where only some were recorded. */
export function gatherHistorySample(): GatherHistory {
  const runs = [{ ...run(11, 0, "07:00", "09:00", false), session: "Kereta Contoh" }, run(12, 1, "05:30", "06:30", false)];
  const rows = [...people.filter(row => row.state).map(row => ({ runId: runs[0].id, personId: row.id, row })), ...people.slice(0, 4).map(row => ({ runId: runs[1].id, personId: row.id, row: { ...row, arrivedAt: at("05:48") } }))];
  return { migrated: true, runs, people: gatherHistory(runs, people.map(({ id, name, department, photo }) => ({ id, name, department, photo })), rows) };
}
