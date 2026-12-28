import { describe, expect, it } from "vitest";
import { awardFloorPlan, awardInputSchema, awardPlanFor, chairsFor, dealAwardSeats, firstName, freeSeatOf, type DealPerson } from "./award-seating";

/* Meja Award Night: the dealer (one table per kelompok), the round-hall plan (two rows of three, or rings), and what the phone gets. Fake people only. */

const NAMES = ["Rani", "Budi", "Sari", "Dewi", "Agus", "Tono", "Wati", "Joko", "Lina", "Rudi", "Maya", "Eko", "Fitri", "Hadi", "Indah", "Yogi"];
let serial = 0;
const person = (groupId: string | null, bod = false): DealPerson => {
  serial += 1;
  return { id: `p${String(serial).padStart(3, "0")}`, name: `${NAMES[serial % NAMES.length]} ${serial}`, groupId, bod };
};
const many = (count: number, groupId: string | null, bod = false) => Array.from({ length: count }, () => person(groupId, bod));

describe("dealAwardSeats", () => {
  it("gives the BOD a table of their own in front, each kelompok one table, and the guest without one the smallest kelompok table", () => {
    const people = [...many(9, "opus"), ...many(1, "opus", true), ...many(9, "haiku"), ...many(1, "haiku", true), ...many(9, "carbon"), ...many(9, "neon"), ...many(10, "astra"), ...many(10, "luna"), ...many(1, null)];
    const tables = dealAwardSeats(people, { groupOrder: ["opus", "haiku", "carbon", "neon", "astra", "luna"] });
    expect(tables.map(table => [table.number, table.groupId, table.members.length])).toEqual([[1, null, 2], [2, "opus", 10], [3, "haiku", 9], [4, "carbon", 9], [5, "neon", 9], [6, "astra", 10], [7, "luna", 10]]);
    // Only the BOD sit in front, and everyone sits once, seats 1.. at each table.
    expect(tables.map(table => table.zone)).toEqual(["depan", ...Array(6).fill("umum")]);
    expect(tables[0].members.map(member => member.id).sort()).toEqual(people.filter(item => item.bod).map(item => item.id).sort());
    const groupOf = new Map(people.map(item => [item.id, item.groupId]));
    for (const table of tables.slice(1)) {
      expect(table.members.map(member => member.seat)).toEqual(table.members.map((_, index) => index + 1));
      expect(table.members.filter(member => groupOf.get(member.id) !== table.groupId).map(member => groupOf.get(member.id))).toEqual(table.number === 2 ? [null] : []);
    }
    expect(new Set(tables.flatMap(table => table.members.map(member => member.id))).size).toBe(people.length);
    expect(tables[1].members.at(-1)!.id).toBe(people.at(-1)!.id);
  });

  it("is the same every time, whatever the order of the input", () => {
    const people = [...many(3, "a", true), ...many(8, "a"), ...many(7, "b"), ...many(2, null)];
    const once = dealAwardSeats(people, { groupOrder: ["a", "b"] });
    expect(dealAwardSeats([...people].reverse(), { groupOrder: ["a", "b"] })).toEqual(once);
  });

  it("never puts more than 12 at a table: the rest join the smallest table", () => {
    const tables = dealAwardSeats([...many(14, "a"), ...many(6, "b"), ...many(9, "c")], { groupOrder: ["a", "b", "c"] });
    expect(tables.map(table => table.members.length)).toEqual([12, 7, 10]);
  });

  it("gives guests without a kelompok tables of their own when there are more of them than tables", () => {
    expect(dealAwardSeats([...many(10, "a"), ...many(14, null)]).map(table => [table.groupId, table.members.length])).toEqual([["a", 10], [null, 7], [null, 7]]);
    expect(dealAwardSeats([...many(12, "a"), ...many(1, null)]).map(table => table.members.length)).toEqual([12, 1]);
    expect(dealAwardSeats(many(21, null)).map(table => table.members.length)).toEqual([7, 7, 7]);
    expect(dealAwardSeats([])).toEqual([]);
  });

  it("counts a person once even when listed twice", () => {
    const one = person("a");
    expect(dealAwardSeats([one, one, ...many(3, "a")]).flatMap(table => table.members)).toHaveLength(4);
  });
});

describe("awardFloorPlan", () => {
  const tablesOf = (count: number, front = 1) => Array.from({ length: count }, (_, index) => ({
    number: index + 1, zone: index < front ? "depan" as const : "umum" as const, seats: [1, 2, 3, 4, 5],
  }));
  const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  /** A table with its chairs reaches 37 from its centre (chair ring 31 + chair 6). */
  const REACH = 37;

  it("draws the round hall, the stage at the top, the dance floor under it and the entrance at the bottom", () => {
    const plan = awardFloorPlan(tablesOf(13));
    const { cx, cy, r } = plan.hall;
    expect(plan.width).toBeCloseTo(2 * cx, 0);
    expect(plan.height).toBeGreaterThan(cy + r);
    expect(plan.stage.labelY).toBeLessThan(plan.stage.front);
    expect(plan.stage.front).toBeLessThan(plan.dance.y);
    expect(plan.hall.door.left).toBeLessThan(plan.hall.cx);
    expect(plan.hall.door.right).toBeGreaterThan(plan.hall.cx);
    expect(plan.dance.y + plan.dance.height).toBeLessThan(cy);
    expect(plan.dance.x + plan.dance.width / 2).toBeCloseTo(cx, 0);
    expect(plan.entrance.y).toBeGreaterThan(cy + r);
    expect(plan.stage.path.startsWith("M ")).toBe(true);
    expect(plan.hall.wall).toContain(" A ");
  });

  for (const count of [8, 10, 13, 16, 20]) {
    it(`places ${count} tables of the same size inside the hall, below the stage, clear of each other, the dance floor and the entrance`, () => {
      const plan = awardFloorPlan(tablesOf(count));
      expect(plan.tables).toHaveLength(count);
      const centre = { x: plan.hall.cx, y: plan.hall.cy };
      for (const table of plan.tables) {
        expect(gap(table, centre) + REACH).toBeLessThanOrEqual(plan.hall.r);
        const { dance } = plan;
        const dx = Math.max(dance.x - table.x, 0, table.x - (dance.x + dance.width));
        const dy = Math.max(dance.y - table.y, 0, table.y - (dance.y + dance.height));
        expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(REACH);
        // None beside the stage: the whole table (chairs too) is below the stage's front edge.
        expect(table.y - REACH).toBeGreaterThan(plan.stage.front);
        // None in the entrance: the walk in from the door gap, a table deep, stays free.
        const walk = { x: plan.hall.door.left, y: plan.hall.cy + plan.hall.r - 2 * REACH - 6, width: plan.hall.door.right - plan.hall.door.left, height: 2 * REACH + 6 };
        const wx = Math.max(walk.x - table.x, 0, table.x - (walk.x + walk.width));
        const wy = Math.max(walk.y - table.y, 0, table.y - (walk.y + walk.height));
        expect(Math.hypot(wx, wy)).toBeGreaterThanOrEqual(REACH);
      }
      for (let i = 0; i < plan.tables.length; i += 1) for (let j = i + 1; j < plan.tables.length; j += 1) {
        expect(gap(plan.tables[i], plan.tables[j])).toBeGreaterThanOrEqual(2 * REACH);
      }
      // Numbers that follow each other stand side by side (one table apart at most, with a little slack along a ring).
      const byNumber = [...plan.tables].sort((a, b) => a.number - b.number);
      for (let index = 1; index < byNumber.length; index += 1) expect(gap(byNumber[index], byNumber[index - 1])).toBeLessThan(2 * REACH * 1.75);
    });
  }

  it("puts the tables dekat panggung first, table 1 by the stage, and is the same every time", () => {
    const tables = [{ number: 3, zone: "depan" as const, seats: [1] }, ...tablesOf(12).filter(table => table.number !== 3).map(table => ({ ...table, zone: "umum" as const }))];
    const plan = awardFloorPlan(tables);
    expect(plan.tables[0].number).toBe(3);
    const nearest = Math.min(...plan.tables.map(table => table.y));
    expect(plan.tables[0].y).toBeCloseTo(nearest, 0);
    // Just below the stage's front, not beside it.
    expect(plan.tables[0].y - REACH - plan.stage.front).toBeGreaterThan(0);
    expect(plan.tables[0].y - REACH - plan.stage.front).toBeLessThan(REACH);
    expect(awardFloorPlan(tables)).toEqual(plan);
    // No band and no front row: every table is drawn the same way.
    expect(plan).not.toHaveProperty("front");
  });

  it("turns seat 1 towards the stage, then clockwise, and draws an empty hall for no tables", () => {
    const plan = awardFloorPlan(tablesOf(13));
    for (const table of plan.tables) {
      expect(table.chairs[0]).toMatchObject({ seat: 1 });
      expect(table.chairs[0].y).toBeLessThan(table.y);
    }
    expect(plan.tables[0].chairs).toHaveLength(5);
    expect(awardFloorPlan([]).tables).toEqual([]);
  });

  for (const count of [1, 2, 3, 4, 5, 6]) {
    it(`stands ${count} full tables in rows of three below the dance floor, inside the hall and clear of each other and the entrance`, () => {
      const seats = Array.from({ length: 12 }, (_, index) => index + 1);
      const plan = awardFloorPlan(Array.from({ length: count }, (_, index) => ({ number: index + 1, zone: "umum" as const, label: "CARBON", seats })));
      const reach = Math.max(...plan.tables[0].chairs.map(chair => gap(chair, plan.tables[0]))) + plan.chairR;
      const rows = [...new Set(plan.tables.map(table => table.y))];
      expect(rows.map(y => plan.tables.filter(table => table.y === y).map(table => table.number))).toEqual([[1, 2, 3], [4, 5, 6]].map(row => row.filter(number => number <= count)).filter(row => row.length));
      for (const table of plan.tables) {
        expect(gap(table, { x: plan.hall.cx, y: plan.hall.cy }) + reach).toBeLessThan(plan.hall.r);
        expect(table.y - reach).toBeGreaterThan(plan.dance.y + plan.dance.height);
        expect(plan.hall.cy + plan.hall.r - table.y - reach).toBeGreaterThan(plan.hall.door.right - plan.hall.door.left - 1);
        for (const other of plan.tables) if (other !== table) expect(gap(table, other)).toBeGreaterThan(2 * reach);
        // Chairs stand apart from each other and from the table.
        expect(gap(table.chairs[0], table.chairs[1])).toBeGreaterThan(2 * plan.chairR);
        expect(gap(table.chairs[0], table) - plan.chairR).toBeGreaterThan(plan.tableR);
      }
      // Every row is centred in the hall.
      for (const y of rows) { const xs = plan.tables.filter(table => table.y === y).map(table => table.x); expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(plan.hall.cx, 0); }
    });
  }

  it("stands the BOD's table alone in the middle in front of the two rows of three", () => {
    const seats = Array.from({ length: 12 }, (_, index) => index + 1);
    const plan = awardFloorPlan(Array.from({ length: 7 }, (_, index) => ({ number: index + 1, zone: index ? "umum" as const : "depan" as const, label: index ? "CARBON" : "BOD", seats })));
    const reach = Math.max(...plan.tables[0].chairs.map(chair => gap(chair, plan.tables[0]))) + plan.chairR;
    const rows = [...new Set(plan.tables.map(table => table.y))];
    expect(rows.map(y => plan.tables.filter(table => table.y === y).map(table => table.number))).toEqual([[1], [2, 3, 4], [5, 6, 7]]);
    expect(plan.tables[0]).toMatchObject({ x: plan.hall.cx, label: "BOD" });
    for (const table of plan.tables) {
      expect(gap(table, { x: plan.hall.cx, y: plan.hall.cy }) + reach).toBeLessThan(plan.hall.r);
      expect(table.y - reach).toBeGreaterThan(plan.dance.y + plan.dance.height);
      for (const other of plan.tables) if (other !== table) expect(gap(table, other)).toBeGreaterThan(2 * reach);
    }
  });

  it("names a table inside it only where there is room: a short label on the two rows, never on the rings", () => {
    const named = (count: number, label: string) => awardFloorPlan(Array.from({ length: count }, (_, index) => ({ number: index + 1, zone: "umum" as const, label, seats: [1] }))).tables[0].label;
    expect(named(6, "CARBON")).toBe("CARBON");
    expect(named(6, "Meja keluarga")).toBe("");
    expect(named(13, "CARBON")).toBe("");
  });

  it("gives a table 4 to 12 chairs", () => {
    expect(chairsFor([])).toBe(10);
    expect(chairsFor([1, 2])).toBe(4);
    expect(chairsFor([1, 7])).toBe(7);
    expect(chairsFor([1, 13])).toBe(12);
  });
});

describe("awardPlanFor (what the phone gets)", () => {
  const tables = [
    { number: 2, label: "OPUS", zone: "umum" as const, sort: 2 },
    { number: 1, label: "BOD", zone: "depan" as const, sort: 1 },
  ];
  const seats = [
    { employeeId: "me", tableNumber: 2, seat: 2 },
    { employeeId: "rani", tableNumber: 2, seat: 1 },
    { employeeId: "budi", tableNumber: 1, seat: 1 },
    { employeeId: "ghost", tableNumber: 9, seat: 1 },
  ];
  const names = new Map([["me", { name: "Sari Ayu" }], ["rani", { name: "Rani Putri" }], ["budi", { name: "Budi" }]]);

  it("names only the viewer's table, by first name, and every table's taken seats without names", () => {
    const plan = awardPlanFor(tables, seats, "me", names)!;
    expect(plan.mine).toEqual({ table: 2, seat: 2, label: "OPUS", zone: "umum" });
    expect(plan.mates).toEqual([{ name: "Rani", seat: 1, me: false }, { name: "Sari", seat: 2, me: true }]);
    expect(plan.tables.map(table => [table.number, table.taken, table.mine])).toEqual([[1, [1], false], [2, [1, 2], true]]);
    expect(JSON.stringify(plan)).not.toContain("Budi");
  });

  it("without a seat: the plan with no table of one's own; without tables: nothing", () => {
    const plan = awardPlanFor(tables, seats, "nobody", names)!;
    expect(plan.mine).toBeNull();
    expect(plan.mates).toEqual([]);
    expect(awardPlanFor([], seats, "me", names)).toBeNull();
  });

  it("reads first names and free seats", () => {
    expect(firstName("  Rani Ayu ")).toBe("Rani");
    expect(freeSeatOf([1, 2, 4])).toBe(3);
    expect(freeSeatOf([1, 2, 3, 4, 5, 6, 7, 8])).toBe(9);
    expect(freeSeatOf(Array.from({ length: 12 }, (_, index) => index + 1))).toBeNull();
  });
});

describe("awardInputSchema", () => {
  it("takes the admin's actions and refuses a seat past 12 or a table past 40", () => {
    expect(awardInputSchema.safeParse({ action: "bagikan" }).success).toBe(true);
    expect(awardInputSchema.safeParse({ action: "tambah-meja", label: "BOD", zone: "depan" }).success).toBe(true);
    const id = "8f14e45f-ceea-467f-a8f5-6a7e3c2b1d00";
    expect(awardInputSchema.safeParse({ action: "pindah", employeeId: id, table: 3, seat: 12 }).success).toBe(true);
    expect(awardInputSchema.safeParse({ action: "pindah", employeeId: id, table: 3, seat: 13 }).success).toBe(false);
    expect(awardInputSchema.safeParse({ action: "hapus-meja", number: 41 }).success).toBe(false);
    expect(awardInputSchema.safeParse({ action: "tambah-meja", label: "x".repeat(41), zone: "umum" }).success).toBe(false);
  });
});
