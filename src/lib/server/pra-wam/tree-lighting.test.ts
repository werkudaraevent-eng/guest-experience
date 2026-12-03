import { beforeEach, describe, expect, it, vi } from "vitest";

/* Christmas Tree Lighting on the server: the setup, the draw, opening the spots, what a person and the TV see (made-up people). */
type Row = { key: string; value: unknown; updated_at: string | null };
const fake = vi.hoisted(() => ({ rows: [] as Row[], employees: [] as Record<string, unknown>[] }));
vi.mock("./questionnaire", () => ({ currentForm: async () => null }));
vi.mock("./mission-sessions", () => ({ missionSessionsState: async () => ({ choices: [] }) }));
vi.mock("../supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from: (table: string) => ({
      select: () => {
        if (table === "pw_settings") return { in: async (_: string, keys: string[]) => ({ data: fake.rows.filter(row => keys.includes(row.key)), error: null }) };
        if (table === "employees") return { eq: () => ({ limit: async () => ({ data: fake.employees, error: null }) }) };
        return { limit: () => Promise.resolve({ data: [], error: null }) };
      },
      upsert: async (row: Row) => { fake.rows = [...fake.rows.filter(item => item.key !== row.key), row]; return { error: null }; },
    }),
  }),
}));

const server = await import("./tree-lighting");
const person = (n: number, gender: "L" | "P", extra: Record<string, unknown> = {}) => ({ id: `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`, full_name: `Orang ${n}`, nickname: "", gender, category: "karyawan", business_unit: "WNS", active: true, ...extra });
const spots = [
  { id: "lobi", name: "Lobi depan", capacity: 6, front: true },
  { id: "pantry", name: "Pantry", capacity: 6, front: false },
];

beforeEach(() => {
  fake.rows = [];
  fake.employees = [...Array.from({ length: 6 }, (_, i) => person(i, "L")), ...Array.from({ length: 6 }, (_, i) => person(10 + i, "P")), person(30, "L", { category: "dw" }), person(31, "P", { business_unit: "TEE" })];
});

describe("Christmas Tree Lighting (server)", () => {
  it("counts who takes part, leaving out DW and TEE", async () => {
    await server.saveTreeSetup({ sessionIds: [], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"] } });
    const state = await server.treeAdminState();
    expect(state.pool).toEqual({ total: 12, men: 6, women: 6, unknown: 0, excluded: 2 });
    expect(state.units).toEqual(["TEE", "WNS"]);
  });

  it("draws everyone taking part, mostly men at the front, and keeps the spots closed", async () => {
    await server.saveTreeSetup({ sessionIds: [], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"] } });
    await server.drawTree();
    const state = await server.treeAdminState();
    expect(state.stats.map(stat => [stat.spotId, stat.size, stat.men])).toEqual([["lobi", 6, 4], ["pantry", 6, 2]]);
    expect(state.setup.revealed).toBe(false);
    const draw = fake.rows.find(row => row.key === "pohon_hasil")!.value as { spotOf: Record<string, string> };
    expect(Object.keys(draw.spotOf)).not.toContain(person(30, "L").id);
  });

  it("shows a person their symbol only, then their spot and group once open", async () => {
    await server.saveTreeSetup({ sessionIds: ["11111111-1111-4111-8111-111111111111"], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"] } });
    await server.drawTree();
    const me = { id: person(0, "L").id };
    const closed = await server.myTree(me);
    expect(closed).toMatchObject({ revealed: false, team: [] });
    expect(closed!.plates.every(item => item.spot === null)).toBe(true);
    expect(await server.treePhotoAllowed(me.id)).toBe(false);
    await server.revealTree(true);
    const open = await server.myTree(me);
    expect(open!.revealed).toBe(true);
    expect(open!.plates[open!.mine].spot).toMatch(/Lobi depan|Pantry/);
    expect(open!.team).toHaveLength(5);
    expect(await server.treePhotoAllowed(me.id)).toBe(true);
    expect(await server.treePhotoAllowed(person(30, "L").id)).toBe(false);
    expect(await server.myTree({ id: person(30, "L").id })).toBeNull();
  });

  it("opens the session's card only for people in the draw", async () => {
    const session = "11111111-1111-4111-8111-111111111111";
    await server.saveTreeSetup({ sessionIds: [session], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"] } });
    expect([...await server.treeSessionsFor({ id: person(0, "L").id }, [session])]).toEqual([]);
    await server.drawTree();
    expect([...await server.treeSessionsFor({ id: person(0, "L").id }, [session, null])]).toEqual([session]);
    expect([...await server.treeSessionsFor({ id: person(30, "L").id }, [session])]).toEqual([]);
  });

  it("gives the TV sizes before opening and people (first names) after", async () => {
    await server.saveTreeSetup({ sessionIds: [], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"] } });
    await server.drawTree();
    const before = await server.treeBoard(id => `/foto/${id}`);
    expect(before.plates.map(item => [item.size, item.members.length, item.spot])).toEqual([[6, 0, null], [6, 0, null]]);
    await server.revealTree(true);
    const after = await server.treeBoard(id => `/foto/${id}`);
    expect(after.plates.map(item => item.members.length)).toEqual([6, 6]);
    expect(after.plates[0].spot).toBe("Lobi depan");
  });

  it("refuses to draw without two spots, or to open before a draw", async () => {
    await server.saveTreeSetup({ sessionIds: [], spots: [spots[0]], rules: { excludeCategories: [], excludeUnits: [] } });
    await expect(server.drawTree()).rejects.toThrow(/2 lokasi/);
    await server.saveTreeSetup({ sessionIds: [], spots, rules: { excludeCategories: [], excludeUnits: [] } });
    await expect(server.revealTree(true)).rejects.toThrow(/Acak kelompok dulu/);
  });
});
