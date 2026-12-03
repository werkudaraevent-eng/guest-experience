import { describe, expect, it } from "vitest";
import { asTreeSetup, boardCardSize, drawGroups, fitCards, spotId, treeSetupSchema, drawPool, spotSizes, stopAngle, type DrawPerson, type Spot } from "./tree-lighting";

/* Christmas Tree Lighting's draw (made-up people). */
const people = (men: number, women: number, unknown = 0): DrawPerson[] => [
  ...Array.from({ length: men }, (_, i) => ({ id: `l${i}`, gender: "L" as const })),
  ...Array.from({ length: women }, (_, i) => ({ id: `p${i}`, gender: "P" as const })),
  ...Array.from({ length: unknown }, (_, i) => ({ id: `u${i}`, gender: "" as const })),
];
const spots: Spot[] = [
  { id: "lobi", name: "Lobi depan", capacity: 9, front: true },
  { id: "teras", name: "Teras depan", capacity: 9, front: true },
  { id: "vasuki", name: "Ruang Vasuki", capacity: 9, front: false },
  { id: "pantry", name: "Pantry", capacity: 9, front: false },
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

  it("puts everyone somewhere, about two thirds men at the front, a fair mix elsewhere", () => {
    const { spotOf, stats } = drawGroups(people(18, 18), spots, 42);
    expect(Object.keys(spotOf)).toHaveLength(36);
    const front = stats.filter(stat => ["lobi", "teras"].includes(stat.spotId));
    front.forEach(stat => { expect(stat.size).toBe(9); expect(stat.men).toBe(6); });
    stats.filter(stat => ["vasuki", "pantry"].includes(stat.spotId)).forEach(stat => { expect(stat.size).toBe(9); expect(stat.men).toBe(3); });
  });

  it("is the same for the same seed and changes with another", () => {
    const a = drawGroups(people(10, 10, 2), spots, 7).spotOf;
    expect(drawGroups(people(10, 10, 2), spots, 7).spotOf).toEqual(a);
    expect(drawGroups(people(10, 10, 2), spots, 8).spotOf).not.toEqual(a);
  });

  it("copes with few men: the front takes the men there are", () => {
    const { stats } = drawGroups(people(3, 30), spots, 1);
    expect(stats.reduce((sum, stat) => sum + stat.size, 0)).toBe(33);
    expect(stats.filter(stat => ["lobi", "teras"].includes(stat.spotId)).reduce((sum, stat) => sum + stat.men, 0)).toBe(3);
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

  it("fits cards to the room measured on the TV", () => {
    const card = fitCards(7, 400, 220, 8, 20);
    const perRow = Math.floor((400 + 8) / (card + 8));
    expect(Math.ceil(7 / perRow) * (card * 4 / 3 + 20 + 8) - 8).toBeLessThanOrEqual(220);
    expect(fitCards(14, 400, 220, 8, 20)).toBeLessThan(card);
  });
});

describe("Christmas Tree Lighting: the setup", () => {
  it("refuses two spots with one name, and reads a stored setup leniently", () => {
    const spot = (id: string, name: string) => ({ id, name, capacity: 5, front: false });
    expect(treeSetupSchema.safeParse({ sessionIds: [], spots: [spot("a", "Lobi"), spot("b", "lobi")], rules: { excludeCategories: [], excludeUnits: [] } }).success).toBe(false);
    expect(asTreeSetup({ spots: [spot("a", "Lobi")], revealed: true })).toMatchObject({ spots: [{ name: "Lobi" }], revealed: true, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"] } });
    // Until the panitia save their own: the six spots, capacity 10, one at the front.
    const start = asTreeSetup(null).spots;
    expect(start.map(spot => spot.name)).toEqual(["Lobby Main Office", "Lobby North Office", "Area Center Main Office", "Komunal atas", "Area depan Lobby yang ada pohon", "Tangga & Limasan"]);
    expect(start.filter(spot => spot.front).map(spot => spot.name)).toEqual(["Area depan Lobby yang ada pohon"]);
    expect(treeSetupSchema.safeParse({ sessionIds: [], spots: start, rules: { excludeCategories: [], excludeUnits: [] } }).success).toBe(true);
    expect(spotId("Lobi depan", ["lobi-depan"])).toBe("lobi-depan-2");
  });
});
