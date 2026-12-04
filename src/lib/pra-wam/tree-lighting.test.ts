import { describe, expect, it } from "vitest";
import { asTreeSetup, upgradeTreeSetup, boardCardSize, drawGroups, drawSites, sitePools, DEFAULT_GUIDE, DEFAULT_RULES, DEFAULT_SPOTS, fitTiles, MAX_SPOTS, PLATES, quotaOf, quotaProblems, splitEvenly, spotId, treeSetupSchema, drawPool, spotSizes, stopAngle, type DrawPerson, type Spot } from "./tree-lighting";

/* Christmas Tree Lighting's draw (made-up people). */
const people = (men: number, women: number, unknown = 0): DrawPerson[] => [
  ...Array.from({ length: men }, (_, i) => ({ id: `l${i}`, gender: "L" as const })),
  ...Array.from({ length: women }, (_, i) => ({ id: `p${i}`, gender: "P" as const })),
  ...Array.from({ length: unknown }, (_, i) => ({ id: `u${i}`, gender: "" as const })),
];
const spots: Spot[] = [
  { id: "lobi", name: "Lobi depan", capacity: 9 },
  { id: "teras", name: "Teras depan", capacity: 9 },
  { id: "vasuki", name: "Ruang Vasuki", capacity: 9 },
  { id: "pantry", name: "Pantry", capacity: 9 },
];

describe("Christmas Tree Lighting: the draw", () => {
  it("leaves out DW and Takshaka (TEE) by default", () => {
    const pool = drawPool([{ id: "a", gender: "L" }, { id: "b", gender: "P", category: "dw" }, { id: "c", gender: "L", units: ["TEE"] }, { id: "d", gender: "P", units: ["WNS"] }]);
    expect(pool.map(person => person.id)).toEqual(["a", "d"]);
  });

  it("sizes spots by capacity, adding up to everyone", () => {
    expect(spotSizes(spots, 36)).toEqual([9, 9, 9, 9]);
    expect(spotSizes([{ ...spots[0], capacity: 2 }, { ...spots[1], capacity: 1 }], 10)).toEqual([7, 3]);
  });

  it("puts everyone somewhere, men and women mixed fairly in every spot", () => {
    const { spotOf, stats } = drawGroups(people(18, 18), spots, 42);
    expect(Object.keys(spotOf)).toHaveLength(36);
    stats.forEach(stat => { expect(stat.size).toBe(9); expect(stat.men).toBeGreaterThanOrEqual(4); expect(stat.men).toBeLessThanOrEqual(5); });
  });

  it("is the same for the same seed and changes with another", () => {
    const a = drawGroups(people(10, 10, 2), spots, 7).spotOf;
    expect(drawGroups(people(10, 10, 2), spots, 7).spotOf).toEqual(a);
    expect(drawGroups(people(10, 10, 2), spots, 8).spotOf).not.toEqual(a);
  });

  it("copes with few men: nobody is lost and no spot gets more than its share", () => {
    const { stats } = drawGroups(people(3, 30), spots, 1);
    expect(stats.reduce((sum, stat) => sum + stat.size, 0)).toBe(33);
    expect(stats.reduce((sum, stat) => sum + stat.men, 0)).toBe(3);
    stats.forEach(stat => expect(stat.men).toBeLessThanOrEqual(1));
  });

  it("stops the wheel with the plate's middle under the pointer", () => {
    expect(stopAngle(0, 8) % 360).toBe(337.5);
    expect(stopAngle(2, 8) % 360).toBe(247.5);
  });

  it("sizes the TV's cards so the largest group fits, smaller as groups grow", () => {
    const small = boardCardSize(6, 7), big = boardCardSize(6, 16);
    expect(small.cols).toBe(3);
    expect(big.card).toBeLessThan(small.card);
    expect(big.card).toBeGreaterThanOrEqual(3.5);
  });

  it("lays nine cards out 3 by 3, and the usual sizes as before", () => {
    expect(boardCardSize(9, 6).cols).toBe(3);
    expect(boardCardSize(8, 6).cols).toBe(4);
    expect(boardCardSize(6, 6).cols).toBe(3);
    expect(boardCardSize(12, 6).cols).toBe(4);
  });

  it("fits the people as list tiles to the room measured on the TV: one column for a few, more for many", () => {
    const few = fitTiles(4, 420, 300, 8, 12);
    expect(few.cols).toBe(1);
    const many = fitTiles(11, 420, 300, 8, 12);
    expect(many.cols).toBeGreaterThan(1);
    expect(many.font).toBeGreaterThanOrEqual(8);
    // A tile is never taller than twice its text, and the rows always fit the box.
    for (const count of [1, 4, 7, 11]) {
      const fit = fitTiles(count, 420, 300, 8, 12);
      expect(fit.row).toBeLessThanOrEqual(fit.font * 2.3 + 0.001);
      expect(Math.ceil(count / fit.cols) * (fit.row + 8) - 8).toBeLessThanOrEqual(300 + 0.001);
    }
    // A long name makes the text smaller, never longer than the column.
    expect(fitTiles(6, 420, 300, 8, 28).font).toBeLessThan(fitTiles(6, 420, 300, 8, 8).font);
  });
});

describe("Christmas Tree Lighting: the setup", () => {
  it("refuses two spots with one name, and reads a stored setup leniently", () => {
    const spot = (id: string, name: string) => ({ id, name, capacity: 5 });
    expect(treeSetupSchema.safeParse({ sessionIds: [], spots: [spot("a", "Lobi"), spot("b", "lobi")], rules: { excludeCategories: [], excludeUnits: [] } }).success).toBe(false);
    expect(asTreeSetup({ spots: [spot("a", "Lobi")], revealed: true })).toMatchObject({ spots: [{ name: "Lobi" }], revealed: true, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: ["TEE"], baliIds: [] } });
    // Until the panitia save their own: five Yogyakarta spots, capacity 10, two in Bali, Ruang CEO and Ruang MD.
    const start = asTreeSetup(null).spots;
    expect(start.map(spot => spot.name)).toEqual(["Lobby Main Office", "Lobby North Office", "Area Center Main Office", "Komunal atas", "Tangga & Limasan", "Depan Kantor Bali", "Dalam Kantor Bali", "Ruang CEO", "Ruang MD"]);
    expect(start.filter(spot => spot.site === "bali").map(spot => spot.capacity)).toEqual([3, 3]);
    expect(treeSetupSchema.safeParse({ sessionIds: [], spots: start, rules: { excludeCategories: [], excludeUnits: [] } }).success).toBe(true);
    expect(spotId("Lobi depan", ["lobi-depan"])).toBe("lobi-depan-2");
  });
});

describe("Christmas Tree Lighting: a setup saved earlier is brought up to date (4 Des 2026)", () => {
  const base = asTreeSetup(null);
  const with_ = (spots: Spot[]) => ({ ...base, spots });
  it("drops the tree area and turns the one room of the CEO and the MD into two, keeping the order and the capacity", () => {
    const old = with_([
      { id: "lobi", name: "Lobi", capacity: 8 }, { id: "area-depan-lobby-pohon", name: "Area depan Lobby yang ada pohon", capacity: 10 },
      { id: "ruang-bod", name: "Ruang BOD", capacity: 7 }, { id: "tangga", name: "Tangga", capacity: 9 },
    ]);
    expect(upgradeTreeSetup(old).spots).toEqual([
      { id: "lobi", name: "Lobi", capacity: 8 }, { id: "ruang-ceo", name: "Ruang CEO", capacity: 7 }, { id: "ruang-md", name: "Ruang MD", capacity: 7 }, { id: "tangga", name: "Tangga", capacity: 9 },
    ]);
  });
  it("leaves a setup already in the new shape as it is (the same object)", () => {
    expect(upgradeTreeSetup(base)).toBe(base);
    const custom = with_([{ id: "lobi", name: "Lobi", capacity: 8 }, { id: "ruang-ceo", name: "Ruang CEO", capacity: 4 }, { id: "ruang-md", name: "Ruang MD", capacity: 6 }, { id: "ruang-ceo-md", name: "Lama", capacity: 5 }]);
    expect(upgradeTreeSetup(custom).spots.map(spot => spot.id)).toEqual(["lobi", "ruang-ceo", "ruang-md", "ruang-ceo-md"]);
  });
});

describe("Christmas Tree Lighting: Ruang CEO, Ruang MD and the guide (4 Des 2026)", () => {
  it("has a symbol for every spot, Ruang CEO and Ruang MD included, each of its own colour", () => {
    expect(MAX_SPOTS).toBe(PLATES.length);
    expect(DEFAULT_SPOTS.length).toBeLessThanOrEqual(MAX_SPOTS);
    expect(new Set(PLATES.map(plate => plate.cookie)).size).toBe(PLATES.length);
    expect(new Set(PLATES.map(plate => plate.color)).size).toBe(PLATES.length);
  });

  it("shares Yogyakarta evenly with Ruang CEO and Ruang MD (two spots), and leaves Bali alone", () => {
    const rooms = ["ruang-ceo", "ruang-md"].map(id => DEFAULT_SPOTS.find(spot => spot.id === id)!);
    expect(DEFAULT_SPOTS.find(spot => spot.id === "ruang-ceo-md")).toBeUndefined();
    // Nine spots to begin with, ten symbols: the room of the CEO gets the crown, the MD's the gift, and the flower waits for a tenth spot.
    expect(DEFAULT_SPOTS).toHaveLength(9);
    expect(MAX_SPOTS).toBe(10);
    expect(PLATES[DEFAULT_SPOTS.findIndex(spot => spot.id === "ruang-ceo")].name).toBe("Mahkota");
    expect(PLATES[DEFAULT_SPOTS.findIndex(spot => spot.id === "ruang-md")].name).toBe("Hadiah");
    expect(PLATES.map(plate => plate.name)).toContain("Bunga");
    expect(PLATES.map(plate => plate.name)).not.toContain("Karangan Bunga");
    for (const room of rooms) { expect(room).toMatchObject({ capacity: 10 }); expect(room.site).toBeUndefined(); }
    const crowd = people(31, 30);
    const spotOf = drawSites(crowd, DEFAULT_SPOTS, DEFAULT_RULES, 4);
    const sizes = DEFAULT_SPOTS.filter(spot => spot.site !== "bali").map(spot => Object.values(spotOf).filter(id => id === spot.id).length);
    expect(sizes.reduce((sum, size) => sum + size, 0)).toBe(61);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    for (const room of rooms) expect(Object.values(spotOf).filter(id => id === room.id).length).toBeGreaterThanOrEqual(8);
  });

  it("starts with the panitia's do and don't, and keeps a stored one or falls back when it is broken", () => {
    expect(asTreeSetup(null).guide).toEqual(DEFAULT_GUIDE);
    expect(DEFAULT_GUIDE.dos).toHaveLength(6);
    expect(DEFAULT_GUIDE.donts).toHaveLength(6);
    const spot = { id: "a", name: "Lobi", capacity: 5 };
    expect(asTreeSetup({ spots: [spot, { ...spot, id: "b", name: "Teras" }], guide: { dos: ["Rapi"], donts: [] } }).guide).toEqual({ dos: ["Rapi"], donts: [] });
    // A broken guide never costs the spots.
    const broken = asTreeSetup({ spots: [spot, { ...spot, id: "b", name: "Teras" }], guide: { dos: [1], donts: "x" } });
    expect(broken.guide).toEqual(DEFAULT_GUIDE);
    expect(broken.spots).toHaveLength(2);
    expect(treeSetupSchema.safeParse({ sessionIds: [], spots: [spot], rules: { excludeCategories: [], excludeUnits: [] }, guide: { dos: Array(9).fill("x"), donts: [] } }).success).toBe(false);
  });
});

describe("Christmas Tree Lighting: two offices", () => {
  const staff = [
    ...people(20, 20).map(person => ({ ...person, units: ["WNS"], category: "karyawan" })),
    { id: "b1", gender: "L" as const, units: ["TEE"], category: "karyawan" }, { id: "b2", gender: "P" as const, units: ["TEE"], category: "karyawan" },
    { id: "b3", gender: "P" as const, units: ["TEE"], category: "karyawan" }, { id: "b4", gender: "L" as const, units: ["TEE"], category: "karyawan" },
    { id: "b5", gender: "L" as const, units: ["TEE"], category: "dw" }, { id: "b6", gender: "P" as const, units: ["WNS"], category: "karyawan" },
  ];
  const rules = { ...DEFAULT_RULES, baliIds: ["b6"] };
  const both: Spot[] = [...spots.slice(0, 3), { id: "depan", name: "Depan Kantor Bali", capacity: 3, site: "bali" }, { id: "dalam", name: "Dalam Kantor Bali", capacity: 3, site: "bali" }];

  it("puts Takshaka (DW too) and anyone added by name in Bali, and only there", () => {
    const pools = sitePools(staff, rules);
    expect(pools.bali.map(person => person.id).sort()).toEqual(["b1", "b2", "b3", "b4", "b5", "b6"]);
    expect(pools.jogja.some(person => person.id.startsWith("b"))).toBe(false);
    for (let seed = 1; seed <= 300; seed += 1) {
      const spotOf = drawSites(staff, both, rules, seed);
      for (const [id, spot] of Object.entries(spotOf)) expect(["depan", "dalam"].includes(spot)).toBe(id.startsWith("b"));
      expect(Object.values(spotOf).filter(spot => spot === "depan")).toHaveLength(3);
    }
  });
});

describe("Christmas Tree Lighting: capacity against the people (4 Des 2026)", () => {
  const set: Spot[] = [{ id: "a", name: "A", capacity: 10 }, { id: "b", name: "B", capacity: 10 }, { id: "c", name: "C", capacity: 3, site: "bali" }, { id: "d", name: "D", capacity: 3, site: "bali" }];

  it("splits evenly, the first spots taking the extra ones, never under 1", () => {
    expect(splitEvenly(61, 6)).toEqual([11, 10, 10, 10, 10, 10]);
    expect(splitEvenly(5, 2)).toEqual([3, 2]);
    expect(splitEvenly(2, 3)).toEqual([1, 1, 1]);
    expect(splitEvenly(10, 0)).toEqual([]);
  });

  it("tells what is left of an office's quota, negative when over", () => {
    expect(quotaOf(set, "jogja", 25)).toEqual({ used: 20, left: 5 });
    expect(quotaOf(set, "bali", 5)).toEqual({ used: 6, left: -1 });
  });

  it("names the offices whose spots hold more than the people there, and says nothing where nobody takes part", () => {
    expect(quotaProblems(set, { jogja: 25, bali: 6 })).toEqual([]);
    expect(quotaProblems(set, { jogja: 18, bali: 5 })).toEqual([
      "Kapasitas lokasi Yogyakarta berjumlah 20, melebihi 18 peserta. Kurangi 2.",
      "Kapasitas lokasi Bali berjumlah 6, melebihi 5 peserta. Kurangi 1.",
    ]);
    expect(quotaProblems(set, { jogja: 0, bali: 0 })).toEqual([]);
  });
});
