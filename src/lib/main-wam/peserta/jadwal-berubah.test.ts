import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkInState, checkInWindow, eventDay, wibDate } from "../rundown";
import { windowOf } from "../panitia/face-tablet";
import { scheduleChanges } from "../admin/rundown";
import type { MwSession, MwTrip, RundownChange } from "../types";
import { agendaRows, movedInRundown, placeChange, timeChange } from "./agenda";
import { homeSlides, nextChangeAt, nowView, travelCandidate, homeCardView } from "./home";
import { refreshDelay } from "./refresh";
import { sessionView } from "./session";
import { watchPaused, watchStep } from "./watch";

/*
 * The schedule changes while people use the app (audit jadwal berubah): the same rundown before and after a change,
 * read at one instant (fake timers), through every rule a participant's screen is made of: the Sekarang card, the slide,
 * the Agenda row, Detail sesi, the absen window (the tablet's too), the moment the open app reloads, and the Berangkat
 * card. Times are WIB; "ke Z" below is the same instant in UTC.
 */

const EVENT = { startDate: "2027-01-05", endDate: "2027-01-07" };
const wib = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`);
/** The phone's clock stands at this WIB time (fake timers); the answer is `new Date()` as the server takes it. */
const clockAt = (date: string, time: string) => { vi.setSystemTime(wib(date, time)); return new Date(); };
const D5 = "2027-01-05", D6 = "2027-01-06", D7 = "2027-01-07";

let counter = 0;
function make(title: string, date: string, from: string, to: string | null, extra: Partial<MwSession> = {}): MwSession {
  counter += 1;
  return {
    id: `s${counter}`, title, kind: "sesi", status: "terbit", startsAt: wib(date, from).toISOString(), endsAt: to ? wib(to < from ? addDay(date) : date, to).toISOString() : null,
    place: "Aula Utama", mapGuideId: null, dresscode: "", bring: "", lineup: [], meal: "", contactId: null, usesAttendance: false, required: false, optional: false,
    module: null, description: "", sort: counter, changedAt: null, changedBy: null, ...extra,
  };
}
const addDay = (date: string) => new Date(wib(date, "12:00").getTime() + 86_400_000).toISOString().slice(0, 10);
/** The same session after a change (the way Rundown live or the admin saves it). */
const changed = (session: MwSession, patch: { from?: string; to?: string | null; date?: string; status?: MwSession["status"]; place?: string }, at = "10:20"): MwSession => {
  const date = patch.date ?? wibDate(session.startsAt);
  return {
    ...session,
    startsAt: patch.from ? wib(date, patch.from).toISOString() : patch.date ? wib(date, "00:00").toISOString() : session.startsAt,
    endsAt: patch.to === undefined ? session.endsAt : patch.to === null ? null : wib(patch.to < (patch.from ?? "00:00") ? addDay(date) : date, patch.to).toISOString(),
    status: patch.status ?? session.status, place: patch.place ?? session.place, changedAt: wib(D5, at).toISOString(), changedBy: "p1",
  };
};
/** What the log says for before → after (the same function the admin saves with; Rundown live's database function writes the same fields). */
const logOf = (before: MwSession, after: MwSession, at = "10:20"): RundownChange =>
  ({ id: `l${before.id}${at}`, sessionId: before.id, changes: scheduleChanges(before, after), notified: true, recipients: 120, changedBy: "p1", changedAt: wib(D5, at).toISOString() });
const card = (sessions: readonly MwSession[], now: Date, extra: { checkedIn?: ReadonlyMap<string, string>; qr?: boolean } = {}) =>
  nowView({ sessions, now, event: EVENT, absenOn: true, checkedIn: extra.checkedIn ?? new Map(), qr: extra.qr ?? false });

beforeEach(() => { vi.useFakeTimers(); counter = 0; });
afterEach(() => { vi.useRealTimers(); });

describe("a session moved later while the app is open (08.00 → 09.00)", () => {
  const before = make("Pemaparan", D5, "08:00", "12:00", { usesAttendance: true });
  const meal = make("Makan siang", D5, "12:00", "13:00", { kind: "makan" });
  const after = changed(before, { from: "09:00", to: "13:00" });
  const mealAfter = changed(meal, { from: "13:00", to: "14:00" });
  const log = [logOf(before, after)];

  it("the Sekarang card goes from 'sedang berlangsung' to '50 menit lagi', counting to the NEW start", () => {
    const now = clockAt(D5, "08:10");
    expect(card([before, meal], now)).toMatchObject({ kind: "sesi", status: "live", time: "08.00–12.00" });
    expect(card([after, mealAfter], now)).toMatchObject({ kind: "sesi", title: "Pemaparan", status: "next", time: "09.00–13.00", when: "50 menit lagi", whenAt: wib(D5, "09:00").toISOString() });
  });

  it("the open app reloads at the next moment of the NEW rundown, counted on the server's clock (not the old 12.00)", () => {
    const now = clockAt(D5, "08:10");
    expect(nextChangeAt([before, meal], now)).toBe(wib(D5, "12:00").toISOString());
    const next = nextChangeAt([after, mealAfter], now);
    expect(next).toBe(wib(D5, "08:30").toISOString()); // absen of the session now opens at 08.30, not 07.30
    // 20 minutes and a second on the server's clock; a phone clock 3 minutes fast still asks at the right moment.
    expect(refreshDelay(next, 0, now.getTime(), 0)).toBe(20 * 60_000 + 1_000);
    expect(refreshDelay(next, 3 * 60_000 * -1, now.getTime() + 3 * 60_000, 0)).toBe(20 * 60_000 + 1_000);
  });

  it("the Agenda row says 'Jam berubah' and is upcoming; Detail sesi says what moved", () => {
    const now = clockAt(D5, "08:10");
    const [row] = agendaRows([after, mealAfter], 1, EVENT, now, log);
    expect(row).toMatchObject({ title: "Pemaparan", start: "09.00", end: "13.00", status: "upcoming", changed: true, next: true });
    expect(sessionView(after, now, log, false).change).toBe("Jadi 09.00–13.00, tadinya 08.00–12.00");
    expect(sessionView(after, now, log, false).status).toBe("upcoming");
  });

  it("the absen window follows the new time, for the tablet too (the server answers by the new hours)", () => {
    const now = clockAt(D5, "08:10");
    expect(checkInState(before, now)).toBe("buka");
    expect(checkInState(after, now)).toBe("belum"); // opens 08.30
    expect(windowOf(checkInWindow(after), now)).toBe("belum");
    expect(windowOf(checkInWindow(after), clockAt(D5, "08:30"))).toBe("buka");
    expect(windowOf(checkInWindow(after), clockAt(D5, "13:31"))).toBe("tutup");
  });
});

describe("a session cancelled while it is the Sekarang card", () => {
  const pemaparan = make("Pemaparan", D5, "08:00", "12:00", { usesAttendance: true });
  const meal = make("Makan siang", D5, "12:00", "13:00", { kind: "makan" });
  const workshop = make("Workshop", D5, "13:00", "15:00");
  const cancelled = changed(pemaparan, { status: "batal" });
  const log = [logOf(pemaparan, cancelled)];

  it("the card moves on to what really comes (the meal), the slide and the countdown with it", () => {
    const now = clockAt(D5, "10:00");
    expect(card([pemaparan, meal, workshop], now)).toMatchObject({ title: "Pemaparan", status: "live" });
    const view = card([cancelled, meal, workshop], now);
    expect(view).toMatchObject({ kind: "sesi", title: "Makan siang", status: "next", when: "2 jam lagi" });
    const slides = homeSlides([cancelled, meal, workshop], now, view);
    expect(slides.slots[0]).toMatchObject({ session: null, empty: "noDone" }); // the cancelled one did not "finish"
    expect(slides.slots[2].session?.title).toBe("Workshop");
  });

  it("the cancelled one is struck through in Agenda (no 'Jam berubah'), Detail sesi says cancelled, nothing waits for its end", () => {
    const now = clockAt(D5, "10:00");
    expect(agendaRows([cancelled, meal, workshop], 1, EVENT, now, log)[0]).toMatchObject({ title: "Pemaparan", status: "cancelled", changed: false });
    expect(sessionView(cancelled, now, log, false)).toMatchObject({ status: "cancelled", change: null });
    expect(nextChangeAt([cancelled, meal, workshop], now)).toBe(wib(D5, "12:00").toISOString()); // the meal's start, not the cancelled 12.00 end/12.30 absen close
  });

  it("restoring it brings the card back, without a 'Jam berubah' pill (only its status moved)", () => {
    const restored = { ...cancelled, status: "terbit" as const };
    const log2 = [...log, logOf(cancelled, restored, "10:40")];
    const now = clockAt(D5, "10:45");
    expect(card([restored, meal, workshop], now)).toMatchObject({ title: "Pemaparan", status: "live" });
    expect(agendaRows([restored, meal, workshop], 1, EVENT, now, log2)[0]).toMatchObject({ status: "live", changed: false });
    expect(movedInRundown(restored, log2)).toBe(false);
  });
});

describe("a session moved earlier than now while people are checked in", () => {
  const pemaparan = make("Pemaparan", D5, "10:00", "12:00", { usesAttendance: true });
  const meal = make("Makan siang", D5, "12:00", "13:00", { kind: "makan" });
  const after = changed(pemaparan, { from: "09:00", to: "10:15" });
  const checkedIn = new Map([[pemaparan.id, wib(D5, "10:05").toISOString()]]);

  it("it is over at once for everyone: the check-in stays (Hadir 10.05), the card moves to the meal", () => {
    const now = clockAt(D5, "10:30");
    expect(card([pemaparan, meal], now, { checkedIn })).toMatchObject({ title: "Pemaparan", status: "live", statusText: "Hadir 10.05" });
    const view = card([after, meal], now, { checkedIn });
    expect(view).toMatchObject({ title: "Makan siang", status: "next", when: "1 jam 30 menit lagi" });
    const [row] = agendaRows([after, meal], 1, EVENT, now, [logOf(pemaparan, after)]);
    expect(row).toMatchObject({ status: "done", changed: true });
    expect(homeSlides([after, meal], now, view).slots[0].session?.title).toBe("Pemaparan"); // Selesai
  });

  it("a person who has not checked in keeps the open absen (QR on) until 30 minutes after the NEW end, then it closes", () => {
    expect(card([after, meal], clockAt(D5, "10:30"), { qr: true })).toMatchObject({ title: "Pemaparan", absen: true, status: "done", absenCloses: "10.45" });
    expect(card([after, meal], clockAt(D5, "10:46"), { qr: true })).toMatchObject({ title: "Makan siang", absen: false });
    expect(card([after, meal], clockAt(D5, "10:30"), { qr: true, checkedIn })).toMatchObject({ title: "Makan siang" });
  });
});

describe("across midnight, and onto another day", () => {
  const gala = make("Gala dinner", D5, "19:00", "22:00", { usesAttendance: true });
  const next = make("Trekking", D6, "06:00", "09:00");
  const late = changed(gala, { from: "21:00", to: "00:30" });
  const log = [logOf(gala, late)];

  it("stays one session of its start day, running past 00.00, then over; the next day begins with the next session", () => {
    expect(late.endsAt).toBe(wib(D6, "00:30").toISOString());
    const night = clockAt(D6, "00:10");
    expect(card([late, next], night)).toMatchObject({ title: "Gala dinner", status: "live", time: "21.00–00.30" });
    // In Agenda it belongs to day 1 (the day it starts) and is lit there, even after midnight; day 2 does not list it.
    expect(agendaRows([late, next], 1, EVENT, night, log)[0]).toMatchObject({ title: "Gala dinner", status: "live" });
    expect(agendaRows([late, next], 2, EVENT, night, log).map(row => row.title)).toEqual(["Trekking"]);
    const over = clockAt(D6, "00:40");
    expect(card([late, next], over)).toMatchObject({ title: "Trekking", status: "next", when: "5 jam 20 menit lagi" });
    expect(homeSlides([late, next], over, card([late, next], over)).slots[0].session?.title).toBe("Gala dinner"); // ended today (the 6th)
    expect(checkInState(late, clockAt(D6, "00:59"))).toBe("buka");
    expect(checkInState(late, clockAt(D6, "01:01"))).toBe("tutup");
  });

  it("Detail sesi says the hours changed, with the end on the next day", () => {
    const view = sessionView(late, clockAt(D5, "20:00"), log, false);
    expect(view.change).toBe("Jadi 21.00–00.30, tadinya 19.00–22.00");
    expect(view.when).toContain("21.00–00.30");
  });

  it("moved to another day by the admin: the row leaves its old day, appears in the new one, says what it was", () => {
    const pemaparan = make("Pemaparan", D5, "08:00", "12:00");
    const moved = changed(pemaparan, { date: D6, from: "08:00", to: "12:00" });
    const log2 = [logOf(pemaparan, moved)];
    const now = clockAt(D5, "07:00");
    expect(agendaRows([moved], 1, EVENT, now, log2)).toEqual([]);
    expect(agendaRows([moved], 2, EVENT, now, log2)[0]).toMatchObject({ title: "Pemaparan", changed: true });
    expect(timeChange(moved, log2)?.text).toMatch(/^Mulai 08\.00|Jadi |Selesai/);
    expect(card([moved], now)).toMatchObject({ kind: "sesi", title: "Pemaparan", status: "next" }); // the next session whenever it is, no gap day
    expect(eventDay(wibDate(moved.startsAt), EVENT)?.day).toBe(2);
  });

  it("the day is the WIB day, not the UTC one: 23.30 WIB on the 5th is 16.30 UTC on the 5th, 00.30 WIB on the 6th is still the 5th in UTC", () => {
    const night = make("Malam", D5, "23:30", "23:50");
    expect(night.startsAt).toBe("2027-01-05T16:30:00.000Z");
    expect(wibDate("2027-01-05T17:30:00Z")).toBe(D6); // 00.30 WIB
    expect(agendaRows([night], 1, EVENT, clockAt(D5, "12:00"), []).map(row => row.title)).toEqual(["Malam"]);
  });
});

describe("two sessions overlapping after a shift", () => {
  const pemaparan = make("Pemaparan", D5, "08:00", "12:00");
  const meal = make("Makan siang", D5, "12:00", "13:00", { kind: "makan" });
  const after = changed(pemaparan, { from: "08:00", to: "12:30" }); // runs into the meal, which stays

  it("a real session wins the card over a meal that overlaps it; Selesai/Akan datang never repeat what is running", () => {
    const now = clockAt(D5, "12:10");
    const view = card([after, meal], now);
    expect(view).toMatchObject({ title: "Pemaparan", status: "live" });
    const slides = homeSlides([after, meal], now, view);
    expect(slides.slots[0].session).toBeNull();
    expect(slides.slots[2].session).toBeNull(); // the meal already started: it is not "akan datang"
    expect(view.kind === "sesi" && view.next).toBeNull(); // nothing starts after the end (12.30) except... the meal started before it
  });

  it("two overlapping real sessions: the one that started first is lit, both are 'live' in Agenda", () => {
    const a = make("A", D5, "09:00", "11:00");
    const b = make("B", D5, "10:00", "12:00");
    const now = clockAt(D5, "10:30");
    expect(card([a, b], now)).toMatchObject({ title: "A" });
    expect(agendaRows([a, b], 1, EVENT, now, []).map(row => row.status)).toEqual(["live", "live"]);
  });
});

describe("a day with no sessions left", () => {
  const morning = make("Pemaparan", D6, "08:00", "12:00");
  const afternoon = make("Workshop", D6, "13:00", "15:00");
  const tomorrow = make("Trekking", D7, "06:00", "09:00");

  it("the last session cancelled: 'Hari ini selesai' says what tomorrow starts with, the slide says 'Sampai jumpa besok'", () => {
    const cancelled = changed(afternoon, { status: "batal" });
    const now = clockAt(D6, "13:30");
    const view = card([morning, cancelled, tomorrow], now);
    expect(view).toMatchObject({ kind: "selesai", tomorrow: { title: "Trekking", when: "Besok 06.00", day: 3 } });
    expect(homeSlides([morning, cancelled, tomorrow], now, view).slots[2]).toMatchObject({ session: null, empty: "tomorrow" });
  });

  it("everything of the day cancelled: the card shows the next day's first session (not a stale one), and no 'selesai'", () => {
    const now = clockAt(D6, "07:00");
    const view = card([changed(morning, { status: "batal" }), changed(afternoon, { status: "batal" }), tomorrow], now);
    expect(view).toMatchObject({ kind: "sesi", title: "Trekking", status: "next" });
  });

  it("the last session of the last day cancelled: 'Hari ini selesai' with nobody after it", () => {
    const now = clockAt(D7, "10:00");
    const view = card([changed(tomorrow, { status: "batal" })], now);
    expect(view).toEqual({ kind: "kosong" }); // nothing published and not cancelled at all
    const view2 = card([make("Penutup", D7, "08:00", "09:00"), changed(tomorrow, { status: "batal" })], now);
    expect(view2).toEqual({ kind: "selesai", tomorrow: null });
    expect(homeSlides([make("Penutup", D7, "08:00", "09:00")], now, view2).slots[2]).toMatchObject({ empty: "noUpcoming" });
  });
});

describe("the way there: a train or a gathering moved (Berangkat card, countdown, kumpul)", () => {
  const trip = (id: string, kind: MwTrip["kind"], title: string, from: string, to: string | null, sort: number): MwTrip => ({
    id, direction: "berangkat", kind, title, place: kind === "kereta" ? "Yogyakarta → Malang" : "Stasiun Tugu", startsAt: wib(D5, from).toISOString(), endsAt: to ? wib(D5, to).toISOString() : null,
    detail: "KA · Ekonomi", note: "", mapUrl: "", coordinatorId: null, sessionId: null, distanceKm: null, vehicles: null, sort,
  });
  const base = [trip("t1", "kumpul", "Kumpul", "05:30", null, 1), trip("t2", "kereta", "Kereta", "06:30", "14:00", 2)];
  const moved = [trip("t1", "kumpul", "Kumpul", "06:00", null, 1), trip("t2", "kereta", "Kereta", "07:00", "14:30", 2)];

  it("the countdown counts to the NEW gathering, then to the new departure, and the open Beranda reloads at each", () => {
    const early = clockAt(D5, "05:10");
    const before = travelCandidate(base, [], early);
    const after = travelCandidate(moved, [], early);
    expect(before && "trip" in before && before.trip).toMatchObject({ countAt: wib(D5, "05:30").toISOString(), countFor: "kumpul 05.30" });
    expect(after && "trip" in after && after.trip).toMatchObject({ countAt: wib(D5, "06:00").toISOString(), countFor: "kumpul 06.00" });
    // The gathering has passed in the new schedule: the card counts to the departure now, at 07.00.
    const later = clockAt(D5, "06:10");
    const second = travelCandidate(moved, [], later);
    expect(second && "trip" in second && second.trip).toMatchObject({ countAt: wib(D5, "07:00").toISOString(), countFor: "berangkat 07.00" });
    // The card asks Beranda to reload when the count passes the gathering (it used to wait for some other moment).
    expect(second && "until" in second && second.until).toBe(wib(D5, "07:00").toISOString());
    const first = travelCandidate(moved, [], early)!;
    expect(nextChangeAt([], early, [first && "until" in first ? first.until : null])).toBe(wib(D5, "06:00").toISOString());
  });

  it("the card's words follow: 'kumpul 06.00' with the countdown, not the old 05.30", () => {
    const early = clockAt(D5, "05:10");
    const candidate = travelCandidate(moved, [], early)!;
    const view = homeCardView(candidate, early);
    expect(view).toMatchObject({ kind: "berangkat", trip: { depart: "07.00", count: "50 menit lagi", countFor: "kumpul 06.00" } });
  });

  it("a meal moved: it gives the card to the real session only within 90 minutes of its NEW start", () => {
    const sarapan = make("Sarapan", D5, "06:00", "08:00", { kind: "makan" });
    const pemaparan = make("Pemaparan", D5, "08:00", "12:00");
    expect(card([sarapan, pemaparan], clockAt(D5, "06:20"))).toMatchObject({ title: "Sarapan" }); // 08.00 is 100 minutes away
    expect(card([sarapan, changed(pemaparan, { from: "07:30", to: "11:30" })], clockAt(D5, "06:20"))).toMatchObject({ title: "Pemaparan", status: "next" }); // 07.30 is 70 minutes away
  });
});

describe("the place changed", () => {
  const pemaparan = make("Pemaparan", D5, "08:00", "12:00", { place: "Aula Utama" });
  const lawn = changed(pemaparan, { place: "Lawn" });
  const log = [logOf(pemaparan, lawn)];

  it("Detail sesi says where it moved from (it used to say nothing for a place alone), also with a time change", () => {
    const now = clockAt(D5, "07:00");
    expect(placeChange(lawn, log)).toBe("Pindah ke Lawn, tadinya Aula Utama");
    expect(placeChange(lawn, log, "en")).toBe("Moved to Lawn, was Aula Utama");
    expect(sessionView(lawn, now, log, false).change).toBe("Pindah ke Lawn, tadinya Aula Utama");
    const both = changed(lawn, { from: "09:00", to: "13:00" }, "10:40");
    const log2 = [...log, logOf(lawn, both, "10:40")];
    expect(sessionView(both, now, log2, false).change).toBe("Jadi 09.00–13.00, tadinya 08.00–12.00 · Pindah ke Lawn, tadinya Aula Utama");
    // moved back: nothing to say
    const back = changed(lawn, { place: "Aula Utama" }, "10:50");
    expect(placeChange(back, [...log, logOf(lawn, back, "10:50")])).toBeNull();
    expect(sessionView(pemaparan, now, [], false).change).toBeNull();
  });

  it("a cancelled session says only that it is cancelled", () => {
    const cancelled = changed(lawn, { status: "batal" });
    expect(sessionView(cancelled, clockAt(D5, "07:00"), [...log, logOf(lawn, cancelled)], false).change).toBeNull();
  });
});

describe("the open app notices a change (ScheduleWatch's rule)", () => {
  it("remembers the first word and reloads only when it differs", () => {
    expect(watchStep(null, "s3@a|t1@b")).toEqual({ seen: "s3@a|t1@b", reload: false });
    expect(watchStep("s3@a|t1@b", "s3@a|t1@b")).toEqual({ seen: "s3@a|t1@b", reload: false });
    expect(watchStep("s3@a|t1@b", "s3@c|t1@b")).toEqual({ seen: "s3@c|t1@b", reload: true });
  });
  it("keeps to itself on the camera screens and the live quiz", () => {
    expect(watchPaused("/wam2026", false)).toBe(false);
    expect(watchPaused("/wam2026/agenda/x", false)).toBe(false);
    expect(watchPaused("/wam2026/momen/kamera", true)).toBe(true);
    expect(watchPaused("/wam2026/kuis/abc", false)).toBe(true);
  });
});
