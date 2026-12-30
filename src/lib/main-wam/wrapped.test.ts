import { describe, expect, it } from "vitest";
import { EMPTY_SCORES, type GroupStanding } from "./klasemen";
import { shareLines, shareTitle, teamPlace, topPhoto, wrappedKg, wrappedNumber } from "./wrapped";
import { SAMPLE_WRAPPED, SAMPLE_WRAPPED_EMPTY } from "./wrapped-sample";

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
      { label: "Foto", value: "38" }, { label: "Poin", value: "3.400" }, { label: "Tim", value: "#3 OPUS" },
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
