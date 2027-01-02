import type { CarbonExtraBoard } from "@/lib/main-wam/panitia/carbon-extra";
import type { NavigatorCarbonList } from "@/lib/main-wam/navigator-karbon";
import type { AttendeeRow } from "@/lib/main-wam/panitia/attendance";
import type { Recipient } from "@/lib/main-wam/panitia/recipients";
import type { TabletData } from "@/lib/main-wam/panitia/face-tablet";
import { EVENT_NAME } from "@/lib/main-wam/olympics-session";
import type { Bout, Slot, SportPlay } from "@/lib/main-wam/lomba";
import { DEFAULT_SETUP, NO_WINNERS, type ManualBoard, type OlympicsBoard, type Winners } from "@/lib/main-wam/nilai";
import { sampleGtsControlView } from "@/lib/main-wam/gts";
import { sampleKaraokeView } from "@/lib/main-wam/karaoke";
import type { LabControl, LabPhase } from "@/lib/main-wam/ai-lab";
import { fieldReviews, fieldSessions, gtsItems, karaokeItem, labItem, type FieldBoard } from "@/lib/main-wam/lapangan";
import { attentionItems } from "@/lib/main-wam/panitia/attention";
import type { CommentCard, ModerationCard } from "@/lib/main-wam/panitia/moderation";
import { liveOfDay, type LiveSession } from "@/lib/main-wam/panitia/rundown";
import { checkInWindow, timeRange, wibDate } from "@/lib/main-wam/rundown";
import { sampleNotifications, samplePeople, sampleSession, sampleSessionIds, sampleSessions, sampleSessionsChanged, sampleSettings, sampleSilentQuestion } from "@/lib/main-wam/sample";
import type { MwSession } from "@/lib/main-wam/types";
import type { AnnounceData } from "@/lib/server/main-wam/panitia/announce";
import type { AttendanceData } from "@/lib/server/main-wam/panitia/attendance";
import type { RundownHistory } from "@/lib/server/main-wam/panitia/rundown";
import { sampleKelompok, sampleKelompokPeople } from "@/lib/main-wam/admin/sample-kelompok";
import type { GroupsBoard } from "@/lib/server/main-wam/panitia/groups";

/*
 * Area C's sample data for dev-preview (no sign-in, 404 in production), from the prototype (SPEC
 * §0.4, K01–K08, B01–B02) on top of fondasi's sample.ts. Every name is made up.
 */

const at = (date: string, time: string) => `${date}T${time}:00+07:00`;
const D1 = "2027-01-04", D2 = "2027-01-05", D3 = "2027-01-06";
const VERSION = "2027-01-05T00:00:00.000000+00:00";
const dimas = samplePeople.dimas;
export const modules = sampleSettings().modules;

/** The four day tabs, as the server makes them (links to the real addresses). */
export function sampleDays(today: number, link: (day: number) => string) {
  return ["Sen, 4 Jan", "Sel, 5 Jan", "Rab, 6 Jan", "Kam, 7 Jan"].map((date, index) => ({ key: String(index + 1), day: `Hari ${index + 1}`, date, today: index + 1 === today, href: link(index + 1) }));
}

/* ── K02 Rundown live ─────────────────────────────────────────────────────────────────────────── */

const live = (session: MwSession, silent: LiveSession["silent"] = null, changedBy: string | null = null): LiveSession => ({
  id: session.id, title: session.title, kind: session.kind, status: session.status, startsAt: session.startsAt, endsAt: session.endsAt, place: session.place,
  optional: session.optional, changedAt: changedBy ? session.changedAt : null, version: VERSION, changedByName: changedBy, silent,
});

/** Day 2 at 10.15 (K02): Batu Night Spectacular changed by Dimas at 08.05, Silent Meeting not open yet. */
export function rundownSessions(variant: "awal" | "disimpan" | "silent-dibuka" = "awal"): LiveSession[] {
  const base = variant === "awal" ? sampleSessions : sampleSessionsChanged();
  return liveOfDay(base, D2).map(session => {
    const silent = session.id === sampleSessionIds.silent
      ? { questionId: sampleSilentQuestion.id, state: variant === "silent-dibuka" ? "buka" as const : "belum" as const, count: null }
      : null;
    if (session.id === sampleSessionIds.bns) return live({ ...session, changedAt: at(D2, "08:05") }, silent, "Dimas");
    return live(session, silent, session.changedBy ? "Dimas" : null);
  });
}

export const rundownHistory: RundownHistory[] = [
  { id: "h1", title: "Pemaparan departemen", text: "Selesai 12.30, tadinya 12.00", by: "Dimas", at: at(D2, "10:20"), notified: true, recipients: 122 },
  { id: "h2", title: "Makan siang", text: "Jam 12.30–13.30, tadinya 12.00–13.00", by: "Dimas", at: at(D2, "10:20"), notified: true, recipients: 122 },
  { id: "h3", title: "Batu Night Spectacular", text: "Tempat Kumpul lobby 19.15, tadinya Lobby hotel", by: "Dimas", at: at(D2, "08:05"), notified: false, recipients: 0 },
];

/* ── K05 Absen sesi ───────────────────────────────────────────────────────────────────────────── */

const ABSENT: [key: string, group: number][] = [["bima", 4], ["tari", 4], ["wawan", 4], ["gilang", 1], ["putri", 9], ["hana", 7], ["yoga", 6], ["dewi", 3]];
const FILL_DEPARTMENTS = ["Sales & Marketing", "CoE", "HRGA", "Finance", "Art & Creative Support"];
const person = (key: string, group: number, extra: Partial<AttendeeRow> = {}): AttendeeRow => ({
  id: samplePeople[key].id, name: samplePeople[key].name, department: samplePeople[key].department, photo: null, checkedInAt: null, method: null, ...extra,
});

/** Pemaparan departemen at 10.15: 112 of 120 present (Rani by QR 07.52, Sari recorded 08.10), 8 not yet. */
export function attendanceRows(allPresent = false): AttendeeRow[] {
  const rows: AttendeeRow[] = [
    person("rani", 4, { checkedInAt: at(D2, "07:52"), method: "qr" }),
    person("sari", 4, { checkedInAt: at(D2, "08:10"), method: "manual" }),
    ...ABSENT.map(([key, group]) => person(key, group, allPresent ? { checkedInAt: at(D2, "08:20"), method: "manual" } : {})),
  ];
  for (let index = 1; rows.length < 120; index += 1) {
    const minute = String(30 + (index % 30)).padStart(2, "0");
    rows.push({ id: `00000000-0000-4000-8099-${String(index).padStart(12, "0")}`, name: `Zaki ${String(index).padStart(3, "0")}`, department: FILL_DEPARTMENTS[index % 5], photo: null, checkedInAt: at(D2, `07:${minute}`), method: "qr" });
  }
  return rows;
}

export function attendanceData(allPresent = false): AttendanceData {
  const pemaparan = sampleSession("pemaparan");
  const sessions = sampleSessions.filter(session => session.usesAttendance);
  return {
    migrated: true, now: at(D2, "10:15"), rows: attendanceRows(allPresent),
    sessions: sessions.map(session => ({ id: session.id, title: session.title, time: timeRange(session), day: ["Sen, 4 Jan", "Sel, 5 Jan", "Rab, 6 Jan", "Kam, 7 Jan"][["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07"].indexOf(wibDate(session.startsAt))], required: session.required })),
    session: { id: pemaparan.id, title: pemaparan.title, label: `${pemaparan.title} · ${timeRange(pemaparan)}`, caption: "Absen dibuka sampai 12.30", canRecord: true },
  };
}

/* ── K05b Absen mode tablet ──────────────────────────────────────────────────────────────────── */

/** The tablet's page at a moment: 54 of 120 in (the made-up Zaki rows past the 54th are still out), Bima not yet. */
export function tabletSample(clock: "buka" | "belum" | "tutup" = "buka", none = false): TabletData {
  const sessions = sampleSessions.filter(session => session.usesAttendance);
  const pemaparan = sampleSession("pemaparan");
  const rows = attendanceRows().map((row, index) => (index > 54 ? { ...row, checkedInAt: null, method: null } : row)).map(row => (row.name === "Bima" ? { ...row, checkedInAt: null, method: null } : row));
  return {
    migrated: true, enrolled: 96, expected: 120, adhocReady: true, now: at(D2, clock === "belum" ? "07:00" : clock === "tutup" ? "13:30" : "10:15"),
    sessions: none ? [] : sessions.map(session => ({
      id: session.id, title: session.title, time: timeRange(session), day: ["Sen, 4 Jan", "Sel, 5 Jan", "Rab, 6 Jan", "Kam, 7 Jan"][["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07"].indexOf(wibDate(session.startsAt))],
      required: session.required, adhoc: false, ...checkInWindow(session),
    })),
    sessionId: none ? null : pemaparan.id, rows: none ? [] : rows,
  };
}

/* ── K06 Pengumuman ───────────────────────────────────────────────────────────────────────────── */

const DEPARTMENTS: [string, number][] = [["Art & Creative Support", 18], ["BOD", 2], ["CoE", 30], ["Corporate", 8], ["Finance", 16], ["HRGA", 14], ["Sales & Marketing", 34]];
const FIRST = ["Adit", "Bima", "Citra", "Dewi", "Eka", "Farah", "Gilang", "Hana", "Indra", "Joko", "Kirana", "Laras", "Maya", "Nina", "Okta", "Putri", "Qori", "Rani", "Sinta", "Tegar", "Ulfa", "Vina", "Wawan", "Yoga", "Zahra", "Arga", "Bella", "Candra", "Dian", "Elok", "Fikri", "Gita"];
const LAST = ["Pratama", "Wijaya", "Santoso", "Lestari", "Hidayat", "Saputra", "Kusuma", "Permana", "Nugroho", "Rahma", "Utami", "Firmansyah"];

/** 122 made-up people in the sample's departments; most have a phone on, 8 are panitia, the two BOD lead their department. */
export const announcePeople: Recipient[] = DEPARTMENTS.flatMap(([department, n], d) => Array.from({ length: n }, (_, k) => {
  const index = DEPARTMENTS.slice(0, d).reduce((sum, [, count]) => sum + count, 0) + k;
  return {
    id: `00000000-0000-4000-8040-${String(index + 1).padStart(12, "0")}`,
    name: department === "BOD" ? ["Pak Hendra", "Bu Ratna"][k] : `${FIRST[index % FIRST.length]} ${LAST[Math.floor(index / FIRST.length)]}`,
    department, bod: department === "BOD", panitia: (["Art & Creative Support", "CoE", "Finance"].includes(department) && k < 2) || (["Corporate", "HRGA"].includes(department) && k < 1), photo: null,
    // About one in four has not turned notifications on.
    phone: index % 4 !== 3 && department !== "BOD",
  };
}));

export const announceSample: AnnounceData = {
  migrated: true,
  me: "Dimas",
  people: announcePeople,
  counts: {
    semua: 122, panitia: announcePeople.filter(person => person.panitia).length,
    departments: DEPARTMENTS.map(([name, count]) => ({ name, count })),
  },
  sent: sampleNotifications.filter(note => note.kind === "pengumuman").map(note => ({ id: note.id, title: note.title, body: note.body, at: note.createdAt, by: "Dimas", audience: "Semua peserta", pinnedUntil: note.pinnedUntil })),
};

/* ── K08 Moderasi ─────────────────────────────────────────────────────────────────────────────── */

const card = (key: string, group: number, created: string, extra: Partial<ModerationCard>): ModerationCard => ({
  id: `00000000-0000-4000-8010-${String(Object.keys(samplePeople).indexOf(key) + 1).padStart(12, "0")}`, owner: samplePeople[key].name,
  createdAt: created, status: "tampil", reports: 1, reasons: [], notes: [], thumb: null, large: null, hiddenBy: null, hiddenAt: null, ...extra,
});
export const moderationReported: ModerationCard[] = [
  card("hana", 7, at(D2, "09:40"), { status: "ditinjau", reports: 3, reasons: ["Saya ada di foto ini dan tidak setuju · 2", "Tidak pantas atau menyinggung · 1"], notes: ["Tolong hapus, saya belum siap difoto."] }),
  card("putri", 9, at(D2, "09:12"), { reasons: ["Memperlihatkan data pribadi atau rahasia"] }),
  card("gilang", 1, at(D1, "20:15"), { reasons: ["Lainnya"], notes: ["Ada nomor kamar terlihat."] }),
];
export const moderationHidden: ModerationCard[] = [
  card("nina", 11, at(D2, "08:30"), { status: "disembunyikan", reports: 2, reasons: ["Tidak pantas atau menyinggung · 2"], hiddenBy: "Dimas", hiddenAt: at(D2, "09:05"), hiddenReason: "Tidak pantas" }),
];

export const moderationComments: { reported: CommentCard[]; hidden: CommentCard[] } = {
  reported: [{
    id: "00000000-0000-4000-8011-000000000001", author: samplePeople.bima.name, postOwner: samplePeople.nina.name, body: "Beli followers murah, chat aku ya!", createdAt: at(D2, "09:50"), status: "tampil", reports: 2, reportedAt: at(D2, "10:05"),
    reasons: ["Spam atau jualan · 2"], notes: [], thumb: null, large: null, hiddenBy: null, hiddenAt: null,
  }],
  hidden: [],
};

/* ── K01 ──────────────────────────────────────────────────────────────────────────────── */

/** The hub: one open game, a vote waiting for its hour, photos to look at. `quiet`: nothing on, nothing waiting. */
export function fieldBoardSample(quiet = false): FieldBoard {
  const now = new Date(at(D2, "10:15"));
  const gts = sampleGtsControlView();
  return {
    now: now.toISOString(), ...fieldSessions(sampleSessions, quiet ? new Date(at(D2, "05:00")) : now), sample: false, missing: [],
    items: [
      ...gtsItems({ ...gts, sessions: gts.sessions.map((session, index) => ({ ...session, status: index || quiet ? "belum" as const : "dibuka" as const, open: !index && !quiet, closesAt: index || quiet ? null : at(D2, "10:40"), levels: session.levels.map(level => ({ ...level, hasPhoto: true })), groups: session.groups.map(group => ({ ...group, players: 4 })) })) }, false)
        .map(item => (item.state === "terbuka" ? { ...item, opener: { name: "Dimas", at: at(D2, "10:10") } } : item)),
      labItem(labControlSample(quiet ? "belum" : "buka").board, false, false, now),
      karaokeItem(quiet ? { ...sampleKaraokeView(), turns: [] } : sampleKaraokeView(), false),
    ],
    reviews: quiet ? [] : fieldReviews({ momen: 3, misi: 2, bingo: 0, wahana: 0 }),
  };
}

/** AI Lab as Lapangan and Monitoring run it: made-up files. */
export function labControlSample(phase: LabPhase, hidden = false): LabControl {
  const file = (id: string, name: string, size: number, by: string, time: string) => ({ id, name, size, by, at: at(D2, time) });
  const files = [[file("f1", "Presentasi.pptx", 8_400_000, "Sari Contoh", "11:20"), file("f2", "Video demo produk untuk klien perusahaan.mp4", 184_000_000, "Bagas Contoh", "12:05")], [], [file("f3", "Katalog.pdf", 2_100_000, "Dimas Contoh", "12:40")]];
  return {
    now: at(D2, "13:10"), hidden, vote: { id: "v1", title: "AI Lab", status: "menunggu", voters: 0 },
    board: { phase, storage: true, hours: { open: at(D2, "09:30"), close: at(D2, "14:00") }, groups: sampleKelompok().slice(0, 6).map(({ id, number, name }, index) => ({ id, number, name, files: phase === "belum" ? [] : files[index] ?? [] })) },
  };
}
export const fieldAttention = attentionItems({ modules: { ...modules, silent: false }, reported: 3, required: [{ session: sampleSession("pemaparan"), present: 112, expected: 120 }], silent: [{ session: sampleSession("silent"), day: 2 }] });

export const D3_BOD = at(D3, "16:00");
export { dimas };

/* ── K09 Kelompok ─────────────────────────────────────────────────────────────────────────────── */

/** 11 kelompok of 6 to 7 made-up people, four more with none yet (the same sample as Admin's Kelompok page). `kosong`: none saved. */
export function groupsBoardSample(variant: "isi" | "kosong" | "belum" = "isi"): GroupsBoard {
  const people = sampleKelompokPeople.map(person => ({ id: person.id, name: person.name, department: person.department, attendee: true }));
  if (variant === "belum") return { groups: [], people: [], migrated: false };
  return { groups: variant === "kosong" ? [] : sampleKelompok(), people, migrated: true };
}

/* Kelola, Jejak karbon: made-up entries and people. */
export const carbonExtraSample: CarbonExtraBoard = {
  storage: "ok", people: 120,
  rows: [
    { id: "a", input: { kind: "sampah", note: "Sampah makan siang", kg: 38.5 }, byName: "Dimas", at: "2027-01-06T13:40:00+07:00" },
    { id: "b", input: { kind: "perjalanan", note: "Mobil belanja logistik", vehicle: "mobil", km: 15, vehicles: 2, roundTrip: true }, byName: "Rani", at: "2027-01-06T09:05:00+07:00" },
    { id: "c", input: { kind: "makan", note: "", portions: 120 }, byName: "Dimas", at: "2027-01-05T15:30:00+07:00" },
  ],
};
export const carbonListSample: NavigatorCarbonList = {
  people: [{ id: "p1", name: "Sari Contoh", department: "Finance", photo: null }, { id: "p2", name: "Bagas Contoh", department: "Creative", photo: null }],
  filled: 118, total: 120, open: true, storage: "ok",
};

const scoreGroups = sampleKelompok().map(({ id, number, name }) => ({ id, number, name }));
/** Gelanggang Nusantara with the first `filled` sports done. */
export function olympicsSample(filled: number): OlympicsBoard {
  const winners = [[1, 0, 2], [1, 3, 0], [4, 1, 0]].map(places => places.map(place => scoreGroups[place].id) as Winners);
  return { groups: scoreGroups, points: DEFAULT_SETUP.points, sports: DEFAULT_SETUP.sports.map((sport, index) => ({ ...sport, winners: index < filled ? winners[index] : NO_WINNERS })), manual: false, locked: false };
}
/** The same morning by its matches: badminton is over, basket is halfway its pools, renang has not begun. */
export function matchesSample(now: number = Date.now()): OlympicsBoard {
  const id = (at: number) => scoreGroups[at].id;
  const bout = (one: number, two: number, score: [number, number], more: Partial<Bout> = {}): Bout => ({ rev: 1, teams: [id(one), id(two)], marks: score, elapsed: 300_000, at: null, done: true, ...more });
  const pools: SportPlay["pools"] = [[id(0), id(1), id(2)], [id(3), id(4), id(5)]];
  const badminton: Partial<Record<Slot, Bout>> = {
    a1: bout(0, 1, [9, 15]), a2: bout(1, 2, [15, 11]), a3: bout(0, 2, [15, 13]), b1: bout(3, 4, [15, 12]), b2: bout(4, 5, [15, 8]), b3: bout(3, 5, [15, 6]),
    s1: bout(1, 4, [15, 10]), s2: bout(3, 0, [12, 15]), p3: bout(4, 3, [9, 15]), f: bout(1, 0, [15, 13]),
  };
  const basket: Partial<Record<Slot, Bout>> = { a1: bout(0, 1, [7, 11]), b1: bout(3, 4, [11, 8]), a2: bout(1, 2, [6, 4], { done: false, elapsed: 131_000, at: now }), b2: bout(4, 5, [3, 5], { done: false, elapsed: 98_000 }) };
  const plays: SportPlay[] = [{ pools, bouts: badminton }, { pools, bouts: basket }, { pools: null, bouts: {} }];
  return { ...olympicsSample(0), now, sports: DEFAULT_SETUP.sports.map((sport, at) => ({ ...sport, play: plays[at], winners: at ? NO_WINNERS : [id(1), id(0), id(3)] })) };
}
export const manualSample: ManualBoard = { groups: scoreGroups, locked: false, items: [{ key: "olympics", title: EVENT_NAME, values: {} }, { key: "workshop", title: "Sesi Kelompok", values: Object.fromEntries(scoreGroups.map((group, index) => [group.id, 900 - index * 100])) }] };
