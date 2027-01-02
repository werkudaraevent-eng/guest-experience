import { describe, expect, it } from "vitest";
import { arrivedRows, awaySections, gatherActionSchema, gatherLine, gatherPingSchema, judgeGather, roundDistance, type GatherRow, gatherFor, likelySession } from "./titik";

/* Titik kumpul: what a reading says, what may be kept of it, and how the panitia's list reads. Made-up coordinates and names. */

const now = new Date("2027-01-05T00:00:00Z");
const point = { latitude: -7.5, longitude: 112.5, radiusM: 200 };
/** `metres` north of the point. */
const fix = (metres: number, accuracy = 20) => ({ latitude: -7.5 + metres / 111_195, longitude: 112.5, accuracy });
const lobby = { name: "Lobi Contoh", lat: -7.5 + 2000 / 111_195, lng: 112.5 };
const judge = (metres: number, accuracy?: number) => judgeGather(fix(metres, accuracy), point, [lobby], now);

describe("judgeGather", () => {
  it("is there inside the circle, and elsewhere outside it with a rounded distance and the known place nearby", () => {
    expect(judge(150)).toEqual({ state: "sampai", distanceM: null, near: null });
    expect(judge(430)).toEqual({ state: "jauh", distanceM: 450, near: null });
    expect(judge(2_040)).toEqual({ state: "jauh", distanceM: 2000, near: "Lobi Contoh" });
  });

  it("never counts a coarse reading as arrived; one that is far even at its near edge is elsewhere, without a place", () => {
    expect(judge(0, 800).state).toBe("kasar");
    expect(judge(2_000, 1_500)).toEqual({ state: "jauh", distanceM: 2000, near: null });
    expect(judge(2_000, 1_900).state).toBe("kasar");
  });

  it("rounds so nobody can be followed", () => {
    expect([10, 74, 980, 1_249, 12_340].map(roundDistance)).toEqual([50, 50, 1000, 1200, 12300]);
  });
});

describe("what is accepted", () => {
  const run = "00000000-0000-4000-8000-000000000001";
  it("a position or a reason, never both, and never a person's own 'sampai'", () => {
    const position = { latitude: 1, longitude: 2, accuracy: 3 };
    expect(gatherPingSchema.safeParse({ run, position }).success).toBe(true);
    expect(gatherPingSchema.safeParse({ run, state: "izin" }).success).toBe(true);
    for (const bad of [{ run, state: "sampai" }, { run }, { run, position, state: "izin" }, { run, position: { ...position, latitude: 91 } }]) expect(gatherPingSchema.safeParse(bad).success).toBe(false);
  });
  it("only the offered distances and hours", () => {
    const save = { action: "simpan", name: " Stasiun ", lat: -7, lng: 112, radiusM: 200 };
    expect(gatherActionSchema.parse(save)).toMatchObject({ name: "Stasiun" });
    expect(gatherActionSchema.safeParse({ ...save, radiusM: 5000 }).success).toBe(false);
    expect(gatherActionSchema.safeParse({ ...save, name: " " }).success).toBe(false);
    expect(gatherActionSchema.safeParse({ action: "aktifkan", pointId: run, hours: 24, notify: true }).success).toBe(false);
  });
});

describe("the panitia's list", () => {
  const row = (name: string, over: Partial<GatherRow> = {}): GatherRow => ({ id: name, name, department: "Contoh", photo: null, state: null, arrivedAt: null, method: null, distanceM: null, near: null, seenAt: null, ...over });
  const seenAt = "2027-01-05T00:41:00Z";
  const rows = [
    row("Satu", { state: "sampai", arrivedAt: seenAt, method: "lokasi" }), row("Dua", { state: "jauh", distanceM: 450, seenAt }), row("Tiga", { state: "jauh", distanceM: 2000, near: "Lobi", seenAt }),
    row("Empat", { state: "jauh", distanceM: 2100, near: "Lobi", seenAt }), row("Lima", { state: "ditolak", seenAt }), row("Enam"), row("Tujuh", { state: "jauh", distanceM: 1200, near: "Alun-alun", seenAt }),
  ];
  it("groups who is not there by where they are, and nobody is left out", () => {
    const sections = awaySections(rows);
    expect(sections.map(section => [section.title, section.rows.map(item => item.name)])).toEqual([
      ["Dekat Lobi", ["Empat", "Tiga"]], ["Dekat Alun-alun", ["Tujuh"]], ["Di tempat lain", ["Dua"]], ["Lokasi belum terbaca", ["Lima"]], ["Belum membuka aplikasi", ["Enam"]],
    ]);
    expect(sections.flatMap(section => section.rows).length + arrivedRows(rows).length).toBe(rows.length);
  });
  it("says it in words", () => {
    expect(rows.map(gatherLine)).toEqual(["07.41, dari lokasi HP", "450 m dari titik, jam 07.41", "2,0 km dari titik, jam 07.41", "2,1 km dari titik, jam 07.41", "Izin lokasi ditolak, jam 07.41", "Contoh", "1,2 km dari titik, jam 07.41"]);
  });
});

describe("for a session", () => {
  const at = (time: string) => `2027-01-05T${time}:00+07:00`;
  const sessions = [{ id: "kereta", title: "Kereta", startsAt: at("10:35"), endsAt: at("16:30") }, { id: "makan", title: "Makan", startsAt: at("17:45"), endsAt: null }];
  it("offers the session that runs, else the next one", () => {
    expect(likelySession(sessions, new Date(at("09:50")))).toBe("kereta");
    expect(likelySession(sessions, new Date(at("12:00")))).toBe("kereta");
    expect(likelySession(sessions, new Date(at("17:00")))).toBe("makan");
    expect(likelySession(sessions, new Date(at("21:00")))).toBeNull();
  });
  it("tells a person what is open or done, never what they missed", () => {
    const done = { sessionId: "kereta", name: "Stasiun", open: false, arrivedAt: at("09:50") }, missed = { sessionId: "makan", name: "Resto", open: false, arrivedAt: null };
    expect(gatherFor([missed, done], "kereta")).toBe(done);
    expect(gatherFor([missed, done], "makan")).toBeNull();
    expect(gatherFor([missed])).toBeNull();
    const now = { ...missed, open: true };
    expect(gatherFor([now, done], "kereta")).toBe(now);
  });
});
