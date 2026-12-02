import { describe, expect, it } from "vitest";
import { sampleRank } from "@/app/dev-preview/tv/sample-rank";
import { initialsOf, podiumOf, pointsLabel, rankPassSeconds, rankScrolls, TV_RANK, type TvRankRow } from "./tv-rank";

const row = (rank: number, name: string, points: number): TvRankRow => ({ rank, name, department: "SM", points });

describe("who stands on the podium", () => {
  it("puts the first in the middle, the second on its left and the third on its right, with their medals", () => {
    const places = podiumOf([row(1, "Contoh Satu", 900), row(2, "Contoh Dua", 700), row(3, "Contoh Tiga", 500), row(4, "Contoh Empat", 400)]);
    expect(places.map(place => [place.row.name, place.slot, place.medal])).toEqual([
      ["Contoh Satu", "tengah", "gold"], ["Contoh Dua", "kiri", "silver"], ["Contoh Tiga", "kanan", "bronze"],
    ]);
    // The lead is how far the best is ahead of the second, said once.
    expect(places.map(place => place.lead)).toEqual([200, null, null]);
  });

  it("lets a tie share a place and its medal, and says no lead when the best is tied", () => {
    const places = podiumOf([row(1, "Contoh Satu", 900), row(1, "Contoh Dua", 900), row(3, "Contoh Tiga", 500)]);
    expect(places.map(place => place.medal)).toEqual(["gold", "gold", "bronze"]);
    expect(places[0].lead).toBeNull();
  });

  it("stands as many as there are, up to three, and none for nobody", () => {
    expect(podiumOf([])).toEqual([]);
    expect(podiumOf([row(1, "Contoh Satu", 900)]).map(place => [place.slot, place.lead])).toEqual([["tengah", null]]);
    expect(podiumOf([row(1, "Contoh Satu", 900), row(2, "Contoh Dua", 700)]).map(place => place.slot)).toEqual(["tengah", "kiri"]);
  });
});

describe("the list beside the podium", () => {
  it("scrolls only when it has more rows than the panel holds, slowly: 2.6 seconds a row, never under half a minute", () => {
    expect(rankScrolls(sampleRank(TV_RANK.fit).rows)).toBe(false);
    expect(rankScrolls(sampleRank(TV_RANK.fit + 1).rows)).toBe(true);
    expect(rankPassSeconds(40)).toBe(104);
    expect(rankPassSeconds(10)).toBe(30);
  });

  it("writes points as the apps do, and a badge from the first letters of a name", () => {
    expect(pointsLabel(6200)).toBe("6.200");
    expect(pointsLabel(-5)).toBe("0");
    expect(initialsOf("Ayu K.")).toBe("AK");
    expect(initialsOf("  rani  ")).toBe("R");
    expect(initialsOf("")).toBe("");
  });

  it("makes a sample whose ties share a place and skip the next (10, 10, 12)", () => {
    expect(sampleRank(12).rows.map(row => row.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 12]);
  });
});
