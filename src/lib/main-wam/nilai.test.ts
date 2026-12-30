import { describe, expect, it } from "vitest";
import { DEFAULT_SETUP, manualSchema, olympicsDone, olympicsResults, olympicsRows, parseOlympics, resultKey, resultSchema, SETUP_KEY, setupSchema, type Winners } from "./nilai";
import { NO_PLAY } from "./lomba";
import { isOlympicsSession } from "./olympics-session";

/* WAM Olympics: the juara of each sport add up to three juara umum, the only ones with points. */

const [A, B, C, D, E, F] = Array.from({ length: 6 }, (_, i) => `00000000-0000-4000-8000-00000000000${i + 1}`);
const groups = [A, B, C, D, E, F].map((id, i) => ({ id, number: i + 1, name: `Tim ${i + 1}` }));
const board = (...winners: Winners[]) => ({ groups, points: DEFAULT_SETUP.points, sports: winners.map((won, i) => ({ id: `s${i}`, name: `Cabang ${i}`, winners: won })) });
const places = (...winners: Winners[]) => Object.fromEntries(olympicsRows(board(...winners)).map(row => [row.number, [row.place, row.points]]));

describe("juara umum", () => {
  it("adds the sports up and gives points to three kelompok only", () => {
    // Tim 1: 3 + 3 + 1 = 7, Tim 2: 2 + 1 + 3 = 6, Tim 3: 1 + 2 = 3, Tim 4: 2.
    expect(places([A, B, C], [A, C, B], [B, D, A])).toEqual({ 1: [1, 300], 2: [2, 200], 3: [3, 100], 4: [4, 0], 5: [null, 0], 6: [null, 0] });
  });

  it("puts more juara 1 first when the sum is equal", () => {
    // Tim 1: 3. Tim 3: 1 + 2 = 3, without a juara 1.
    const rows = places([A, B, C], [D, C, E]);
    expect([rows[4], rows[1], rows[3]]).toEqual([[1, 300], [1, 300], [3, 100]]);
  });

  it("shares a place and its points when still equal, and skips the next", () => {
    expect(places([A, B, C], [B, C, A], [C, A, B])).toEqual({ 1: [1, 300], 2: [1, 300], 3: [1, 300], 4: [null, 0], 5: [null, 0], 6: [null, 0] });
  });

  it("gives no points until every sport has its three juara", () => {
    const half = board([A, B, C], [A, B, null]);
    expect(olympicsDone(half.sports)).toBe(false);
    expect(olympicsRows(half).every(row => row.points === 0)).toBe(true);
    expect(olympicsRows(half)[0]).toMatchObject({ number: 1, place: 1 });
    expect(olympicsDone([])).toBe(false);
  });
});

describe("Hasil Gelanggang Nusantara, for everyone", () => {
  it("counts gold, silver and bronze per kelompok, names who won each sport, and carries no Klasemen points", () => {
    const results = olympicsResults(groups, board([A, B, null], [null, null, null]).sports);
    expect(results.table.slice(0, 3)).toEqual([
      { ...groups[0], won: [1, 0, 0], total: 3, place: 1 }, { ...groups[1], won: [0, 1, 0], total: 2, place: 2 }, { ...groups[2], won: [0, 0, 0], total: 0, place: null },
    ]);
    expect(results.table).toHaveLength(6);
    expect(results.sports).toEqual([
      { id: "s0", name: "Cabang 0", winners: [groups[0], groups[1], null] },
      { id: "s1", name: "Cabang 1", winners: [null, null, null] },
    ]);
  });

  it("is opened from the session the sports are played in", () => {
    for (const title of ["Werkudara Got Talent: Gelanggang Nusantara", "Werkudara Got Talent: Sport", "Sport Pagi: WAM Olympics"]) expect(isOlympicsSession(title), title).toBe(true);
    for (const title of ["Team Building: Jatim Park Time Bank Race", "Transportasi ke hotel", "Karaoke Night"]) expect(isOlympicsSession(title), title).toBe(false);
  });
});

describe("what is saved and sent", () => {
  it("starts with the sports of the Agenda and 300, 200, 100", () => {
    const { points, sports } = parseOlympics([]);
    expect(points).toEqual([300, 200, 100]);
    expect(sports.map(sport => sport.name)).toEqual(["Badminton", "Basket 3 lawan 3", "Estafet renang"]);
    expect(sports.every(sport => !sport.winners.some(Boolean))).toBe(true);
  });

  it("reads the juara of the sports in the setup, ignoring a removed sport and a row it cannot read", () => {
    const { sports } = parseOlympics([
      { key: SETUP_KEY, value: { points: [90, 60, 30], sports: [{ id: "lari", name: "Lari" }, { id: "voli", name: "Voli" }] } },
      { key: resultKey("lari"), value: { winners: [A, B, null], by: "x" } }, { key: resultKey("voli"), value: { winners: "rusak" } }, { key: resultKey("renang"), value: { winners: [C, D, E] } },
    ]);
    expect(sports).toEqual([{ id: "lari", name: "Lari", winners: [A, B, null], typed: true, play: NO_PLAY }, { id: "voli", name: "Voli", winners: [null, null, null], typed: false, play: NO_PLAY }]);
  });

  it("refuses one kelompok twice in a sport, points out of order, sports with one name, and points past the most", () => {
    expect(resultSchema.safeParse({ sportId: "renang", winners: [A, A, null] }).success).toBe(false);
    expect(resultSchema.safeParse({ sportId: "renang", winners: [A, null, null] }).success).toBe(true);
    const sports = DEFAULT_SETUP.sports;
    expect(setupSchema.safeParse({ points: [100, 200, 300], sports }).success).toBe(false);
    expect(setupSchema.safeParse({ points: [300, 200, 100], sports: [sports[2], { id: "x", name: "estafet RENANG" }] }).success).toBe(false);
    expect(manualSchema.safeParse({ key: "workshop", values: { [A]: 1001 } }).success).toBe(false);
    expect(manualSchema.safeParse({ key: "workshop", values: { [A]: 1000 } }).success).toBe(true);
  });
});
