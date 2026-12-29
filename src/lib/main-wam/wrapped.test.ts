import { describe, expect, it } from "vitest";
import { EMPTY_SCORES, type GroupStanding } from "./klasemen";
import { shareLines, shareTitle, summarizeAttendance, teamPlace, topPhoto, wrappedKg, wrappedNumber, type WrappedSessionRow } from "./wrapped";
import { SAMPLE_WRAPPED, SAMPLE_WRAPPED_EMPTY } from "./wrapped-sample";

const session = (id: string, title: string, day: number, extra: Partial<WrappedSessionRow> = {}): WrappedSessionRow =>
  ({ id, title, startsAt: `2027-01-0${day}T09:00:00+07:00`, status: "terbit", usesAttendance: true, ...extra });

describe("Wrapped: Kehadiran", () => {
  const sessions = [
    session("c", "Awarding Night", 7), session("a", "Kereta ke Malang", 5), session("b", "Karaoke Battle", 6),
    session("d", "Makan siang", 6, { usesAttendance: false }), session("e", "Draf", 6, { status: "draf" }), session("f", "Batal", 6, { status: "batal" }),
  ];

  it("counts published sessions with Absen only, first and last by time, the most photos as the most lively", () => {
    expect(summarizeAttendance(sessions, ["c", "a", "b", "d", "e"], ["b", "b", "c", null, "x"])).toEqual({
      attended: 3, total: 3, first: "Kereta ke Malang", lively: "Karaoke Battle", last: "Awarding Night",
    });
  });

  it("no lively session without photos; null without any check-in or any session with Absen", () => {
    expect(summarizeAttendance(sessions, ["a"], [])).toEqual({ attended: 1, total: 3, first: "Kereta ke Malang", lively: null, last: "Kereta ke Malang" });
    expect(summarizeAttendance(sessions, [], ["a"])).toBeNull();
    expect(summarizeAttendance([session("d", "Makan", 5, { usesAttendance: false })], ["d"], [])).toBeNull();
  });
});

describe("Wrapped: Momen", () => {
  const photos = [{ id: "p1", takenAt: "2027-01-06T10:00:00Z" }, { id: "p2", takenAt: "2027-01-05T10:00:00Z" }, { id: "p3", takenAt: "2027-01-07T10:00:00Z" }];
  it("the most reactions wins, the earlier photo on a tie, none without reactions", () => {
    expect(topPhoto(photos, new Map([["p1", 4], ["p2", 4], ["p3", 2]]))).toMatchObject({ id: "p2", reactions: 4 });
    expect(topPhoto(photos, new Map([["p3", 9]]))).toMatchObject({ id: "p3", reactions: 9 });
    expect(topPhoto(photos, new Map())).toBeNull();
  });
});

describe("Wrapped: Tim", () => {
  const group = (id: string, number: number, members: string[], misi: number): GroupStanding =>
    ({ id, number, name: id.toUpperCase(), members: members.map(member => ({ id: member, name: member, department: "" })), scores: { ...EMPTY_SCORES, misi } });

  it("the place in the Klasemen (a tie shares it) and the number of teammates", () => {
    const standings = [group("opus", 1, ["rani", "sari", "dewi"], 300), group("haiku", 2, ["budi"], 500), group("luna", 3, ["eka"], 500)];
    expect(teamPlace(standings, "rani")).toEqual({ name: "OPUS", rank: 3, mates: 2 });
    expect(teamPlace(standings, "eka")).toEqual({ name: "LUNA", rank: 1, mates: 0 });
  });

  it("no place while nothing is scored; no kelompok, no name", () => {
    expect(teamPlace([group("opus", 1, ["rani"], 0)], "rani")).toEqual({ name: "OPUS", rank: null, mates: 0 });
    expect(teamPlace([group("opus", 1, ["sari"], 10)], "rani")).toEqual({ name: null, rank: null, mates: 0 });
  });
});

describe("Wrapped: kartu bagikan", () => {
  it("shows only the lines that have data, in Indonesian number style", () => {
    expect(shareTitle(SAMPLE_WRAPPED)).toBe("Rani · OPUS");
    expect(shareLines(SAMPLE_WRAPPED)).toEqual([
      { label: "Sesi hadir", value: "14/16" }, { label: "Foto", value: "38" }, { label: "Poin", value: "3.400" }, { label: "Tim", value: "#3 OPUS" },
    ]);
    expect(shareTitle(SAMPLE_WRAPPED_EMPTY)).toBe("Rani");
    expect(shareLines(SAMPLE_WRAPPED_EMPTY)).toEqual([]);
  });

  it("formats numbers and kilograms", () => {
    expect(wrappedNumber(3400)).toBe("3.400");
    expect(wrappedKg(12.43)).toBe("12,4 kg");
    expect(wrappedKg(15)).toBe("15 kg");
  });
});
