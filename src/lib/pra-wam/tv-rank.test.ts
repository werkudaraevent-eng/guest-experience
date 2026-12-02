import { describe, expect, it } from "vitest";
import { sampleRank } from "@/app/dev-preview/tv/sample-rank";
import { initialsOf, nameLength, podiumOf, pointsLabel, rankPassSeconds, rankScrolls, TV_RANK, type TvRankRow } from "./tv-rank";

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

describe("from WLM's board to the TV's", () => {
  const source = (rank: number, name: string, points: number, photo: string | null = `/api/wam/photo/${name}?v=1`) => ({ rank, employeeId: `id-${name}`, name, department: "Business Analyst & Strategy", points, photo });
  const input = (items: ReturnType<typeof source>[], champion = source(1, "Juara", 7480)) => ({
    today: "2026-12-02", lastMonthDay: "2026-11-30", items, champion, photoOf: (person: { photo?: string | null }) => (person.photo ? `/tv-foto/${person.photo.length}` : null), abbreviate: (department: string) => department.slice(0, 3),
  });

  it("names the race by the month, says the days left as WLM does, and names last month for the champion", async () => {
    const { buildRank, daysLeftText, monthName } = await import("./tv-rank");
    const rank = buildRank(input([source(1, "Contoh Satu", 900)]));
    expect(rank).toMatchObject({ title: "Peringkat", race: "Balapan Desember", left: "Sisa 30 hari", champion: { name: "Juara", month: "November", points: 7480 } });
    expect([monthName("2026-11-30"), monthName("2027-01-05")]).toEqual(["November", "Januari"]);
    expect([daysLeftText("2026-12-31"), daysLeftText("2026-12-30"), daysLeftText("2026-02-28"), daysLeftText("2026-02-01")]).toEqual(["Hari terakhir", "Sisa 2 hari", "Hari terakhir", "Sisa 28 hari"]);
  });

  it("carries only what a TV may show: no id, the department short, the picture address of the TV", async () => {
    const { buildRank } = await import("./tv-rank");
    const rank = buildRank(input([source(1, "Contoh Satu", 900), source(2, "Contoh Dua", 800, null)]));
    expect(rank.rows).toEqual([
      { rank: 1, name: "Contoh Satu", department: "Bus", points: 900, photo: expect.stringContaining("/tv-foto/") },
      { rank: 2, name: "Contoh Dua", department: "Bus", points: 800, photo: null },
    ]);
    expect(JSON.stringify(rank)).not.toContain("id-Contoh");
    expect(JSON.stringify(rank)).not.toContain("/api/wam/photo");
  });

  it("carries the first hundred, and no champion when nobody won last month", async () => {
    const { buildRank, TV_RANK_MOST } = await import("./tv-rank");
    const many = Array.from({ length: 150 }, (_, index) => source(index + 1, `Contoh ${index + 1}`, 1000 - index));
    expect(buildRank(input(many)).rows).toHaveLength(TV_RANK_MOST);
    expect(buildRank({ ...input(many), champion: null }).champion).toBeNull();
    expect(buildRank(input(many, source(1, "Juara", 0))).champion).toBeNull();
  });
});

describe("the size a name is set in", () => {
  it("sets a long name smaller instead of cutting it: normal up to 20 letters, medium to 30, small over", () => {
    expect([nameLength("Ayu K."), nameLength("x".repeat(20)), nameLength("x".repeat(21)), nameLength("x".repeat(30)), nameLength("x".repeat(31))]).toEqual([undefined, undefined, "m", "m", "l"]);
    expect(nameLength("  Kusumawardhani Prasetyaningrum Wibisono  ")).toBe("l");
  });
});
