import { beforeEach, describe, expect, it, vi } from "vitest";

/* Christmas Tree Lighting on the server: the setup, the draw, opening the spots, what a person and the TV see (made-up people). */
type Row = { key: string; value: unknown; updated_at: string | null };
const fake = vi.hoisted(() => ({ rows: [] as Row[], employees: [] as Record<string, unknown>[], spinReads: 0, treeReads: 0 }));
vi.mock("./questionnaire", () => ({ currentForm: async () => null }));
vi.mock("./mission-sessions", () => ({ missionSessionsState: async () => ({ choices: [] }) }));
vi.mock("../supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from: (table: string) => ({
      select: () => {
        if (table === "pw_settings") return {
          in: async (_: string, keys: string[]) => { fake.treeReads += 1; return { data: fake.rows.filter(row => keys.includes(row.key)), error: null }; },
          like: (_: string, pattern: string) => ({ limit: async () => { fake.spinReads += 1; return { data: fake.rows.filter(row => row.key.startsWith(pattern.replace("%", ""))), error: null }; } }),
        };
        if (table === "employees") return { eq: () => ({ limit: async () => ({ data: fake.employees, error: null }) }) };
        return { limit: () => Promise.resolve({ data: [], error: null }) };
      },
      delete: () => ({
        eq: async (_: string, key: string) => { fake.rows = fake.rows.filter(row => row.key !== key); return { error: null }; },
        like: async (_: string, pattern: string) => { fake.rows = fake.rows.filter(row => !row.key.startsWith(pattern.replace("%", ""))); return { error: null }; },
      }),
      upsert: async (row: Row) => { fake.rows = [...fake.rows.filter(item => item.key !== row.key), row]; return { error: null }; },
    }),
  }),
}));

const server = await import("./tree-lighting");
const person = (n: number, gender: "L" | "P", extra: Record<string, unknown> = {}) => ({ id: `00000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`, full_name: `Orang ${n}`, nickname: "", gender, category: "karyawan", business_unit: "WNS", active: true, ...extra });
const spots = [
  { id: "lobi", name: "Lobi depan", capacity: 6 },
  { id: "pantry", name: "Pantry", capacity: 6 },
];

beforeEach(() => {
  server.forgetTree();
  fake.spinReads = 0; fake.treeReads = 0;
  fake.rows = [];
  fake.employees = [...Array.from({ length: 6 }, (_, i) => person(i, "L")), ...Array.from({ length: 6 }, (_, i) => person(10 + i, "P")), person(30, "L", { category: "dw" }), person(31, "P", { business_unit: "TEE" })];
});

describe("Christmas Tree Lighting (server): a setup saved before 4 Des 2026", () => {
  const rules = { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: [], baliIds: [] };
  const oldSetup = (spots: unknown[]) => ({ sessionIds: [], spots, rules, showCount: false, revealed: false, revealedAt: null });

  it("drops the tree area and splits the room of the CEO and the MD by itself, while nobody is drawn", async () => {
    fake.rows = [{ key: "pohon_setup", value: oldSetup([
      { id: "lobi", name: "Lobi depan", capacity: 5, front: false }, { id: "area-depan-lobby-pohon", name: "Area depan Lobby yang ada pohon", capacity: 5, front: true },
      { id: "ruang-ceo-md", name: "Ruang CEO dan MD", capacity: 5, front: false },
    ]), updated_at: null }];
    const state = await server.treeAdminState();
    expect(state.setup.spots.map(spot => [spot.id, spot.name, spot.capacity])).toEqual([["lobi", "Lobi depan", 5], ["ruang-ceo", "Ruang CEO", 5], ["ruang-md", "Ruang MD", 5]]);
    // Acak kelompok then keeps the up to date setup.
    await server.drawTree();
    const kept = fake.rows.find(row => row.key === "pohon_setup")!.value as { spots: { id: string }[] };
    expect(kept.spots.map(spot => spot.id)).toEqual(["lobi", "ruang-ceo", "ruang-md"]);
  });

  it("leaves a setup alone once it is drawn (the draw keeps its spot codes)", async () => {
    fake.rows = [{ key: "pohon_setup", value: oldSetup([{ id: "lobi", name: "Lobi depan", capacity: 5 }, { id: "ruang-ceo-md", name: "Ruang CEO dan MD", capacity: 5 }]), updated_at: null },
      { key: "pohon_hasil", value: { seed: 1, drawnAt: "2026-12-04T09:00:00Z", spotOf: { a: "ruang-ceo-md" } }, updated_at: null }];
    expect((await server.treeAdminState()).setup.spots.map(spot => spot.id)).toEqual(["lobi", "ruang-ceo-md"]);
  });
});

describe("Christmas Tree Lighting (server)", () => {
  it("refuses a setup whose capacity is more than the people taking part", async () => {
    const rules = { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: [], baliIds: [] };
    await expect(server.saveTreeSetup({ sessionIds: [], spots: [{ ...spots[0], capacity: 8 }, spots[1]], rules })).rejects.toThrow(/Kapasitas lokasi Yogyakarta berjumlah 14, melebihi 12 peserta\. Kurangi 2\./);
    await server.saveTreeSetup({ sessionIds: [], spots: [{ ...spots[0], capacity: 5 }, spots[1]], rules });
  });

  it("counts who takes part, leaving out DW and TEE", async () => {
    await server.saveTreeSetup({ sessionIds: [], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: [], baliIds: [] } });
    const state = await server.treeAdminState();
    expect(state.pool).toEqual({ total: 12, men: 6, women: 6, unknown: 0, excluded: 2 });
    expect(state.units).toEqual(["TEE", "WNS"]);
  });

  it("draws everyone taking part and keeps the spots closed", async () => {
    await server.saveTreeSetup({ sessionIds: [], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: [], baliIds: [] } });
    await server.drawTree();
    const state = await server.treeAdminState();
    expect(state.stats.map(stat => [stat.spotId, stat.size, stat.men])).toEqual([["lobi", 6, 3], ["pantry", 6, 3]]);
    expect(state.setup.revealed).toBe(false);
    const draw = fake.rows.find(row => row.key === "pohon_hasil")!.value as { spotOf: Record<string, string> };
    expect(Object.keys(draw.spotOf)).not.toContain(person(30, "L").id);
  });

  it("shows a person their symbol only, then their spot and group once open", async () => {
    await server.saveTreeSetup({ sessionIds: ["11111111-1111-4111-8111-111111111111"], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: [], baliIds: [] } });
    await server.drawTree();
    const me = { id: person(0, "L").id };
    const closed = await server.myTree(me);
    expect(closed).toMatchObject({ revealed: false, team: [], guide: null });
    expect(closed!.plates.every(item => item.spot === null)).toBe(true);
    expect(await server.treePhotoAllowed(me.id)).toBe(false);
    await server.revealTree(true);
    const open = await server.myTree(me);
    expect(open!.revealed).toBe(true);
    expect(open!.plates[open!.mine].spot).toMatch(/Lobi depan|Pantry/);
    expect(open!.team).toHaveLength(5);
    // The panitia's do and don't come with the open spot (the default list until they edit it).
    expect(open!.guide!.dos.length).toBeGreaterThan(0);
    expect(open!.guide!.donts.length).toBeGreaterThan(0);
    expect(await server.treePhotoAllowed(me.id)).toBe(true);
    expect(await server.treePhotoAllowed(person(30, "L").id)).toBe(false);
    expect(await server.myTree({ id: person(30, "L").id })).toBeNull();
  });

  it("saves the panitia's own do and don't, and keeps them when the setup is saved without", async () => {
    const rules = { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: [], baliIds: [] };
    await server.saveTreeSetup({ sessionIds: [], spots, rules, guide: { dos: ["Rapi"], donts: ["Paku"] } });
    expect((await server.treeAdminState()).setup.guide).toEqual({ dos: ["Rapi"], donts: ["Paku"] });
    await server.saveTreeSetup({ sessionIds: [], spots, rules });
    expect((await server.treeAdminState()).setup.guide).toEqual({ dos: ["Rapi"], donts: ["Paku"] });
  });

  it("opens the session's card only for people in the draw", async () => {
    const session = "11111111-1111-4111-8111-111111111111";
    await server.saveTreeSetup({ sessionIds: [session], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: [], baliIds: [] } });
    expect([...await server.treeSessionsFor({ id: person(0, "L").id }, [session])]).toEqual([]);
    await server.drawTree();
    expect([...await server.treeSessionsFor({ id: person(0, "L").id }, [session, null])]).toEqual([session]);
    expect([...await server.treeSessionsFor({ id: person(30, "L").id }, [session])]).toEqual([]);
  });

  it("gives the TV sizes at first, shows each person as they spin, and opens every spot with Selesai memutar", async () => {
    await server.saveTreeSetup({ sessionIds: [], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: [], baliIds: [] } });
    await server.drawTree();
    const before = await server.treeBoard(id => `/foto/${id}`);
    expect(before.plates.map(item => [item.size, item.members.length, item.spot, item.spun])).toEqual([[6, 0, null, null], [6, 0, null, null]]);
    await server.recordSpin({ id: person(0, "L").id });
    // Live (4 Des 2026): the first spinner is on the TV at once, but no spot's name is shown before Selesai memutar.
    const live = await server.treeBoard(id => `/foto/${id}`);
    expect(live.revealed).toBe(false);
    expect(live.plates.reduce((sum, item) => sum + item.members.length, 0)).toBe(1);
    expect(live.plates.every(item => item.spot === null)).toBe(true);
    expect(await server.treePhotoAllowed(person(0, "L").id)).toBe(true);
    expect(await server.treePhotoAllowed(person(10, "P").id)).toBe(false);
    await server.recordSpin({ id: person(10, "P").id });
    expect((await server.treeBoard(id => `/foto/${id}`)).plates.reduce((sum, item) => sum + item.members.length, 0)).toBe(2);
    await server.revealTree(true);
    const after = await server.treeBoard(id => `/foto/${id}`);
    // Selesai memutar: every person of each group is on the TV, the ones who spun first.
    expect(after.plates.reduce((sum, item) => sum + item.members.length, 0)).toBe(12);
    expect(after.plates.every(item => item.members.length === item.size)).toBe(true);
    expect(after.plates.flatMap(item => item.members.slice(0, 1)).length).toBe(2);
    expect(after.plates.every(item => item.members.every(member => member.key && !member.key.includes("0000")))).toBe(true);
    expect(after.plates.map(item => item.spot)).toEqual(["Lobi depan", spots[1].name]);
  });

  it("opens a person's group and do and don't as soon as they spun, and puts them on the TV, but every spot's name waits for Selesai memutar", async () => {
    await server.saveTreeSetup({ sessionIds: [], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: [], baliIds: [] } });
    await server.drawTree();
    const me = { id: person(0, "L").id }, other = { id: person(1, "L").id };
    expect(await server.myTree(me)).toMatchObject({ revealed: false, spun: false, team: [], guide: null });
    await server.recordSpin(me);
    const mine = (await server.myTree(me))!;
    expect(mine).toMatchObject({ revealed: true, spun: true });
    expect(mine.plates.every(item => item.spot === null)).toBe(true);
    expect(mine.team).toHaveLength(5);
    expect(mine.guide!.dos.length).toBeGreaterThan(0);
    // Someone who has not spun yet sees nothing of it, and the TV shows only the one who spun.
    expect(await server.myTree(other)).toMatchObject({ revealed: false, team: [], guide: null });
    expect((await server.myTree(other))!.plates.every(item => item.spot === null)).toBe(true);
    const tv = await server.treeBoard(id => `/foto/${id}`);
    expect(tv.revealed).toBe(false);
    expect(tv.plates.flatMap(item => item.members)).toHaveLength(1);
    expect(tv.plates.every(item => item.spot === null)).toBe(true);
    // Selesai memutar opens the names, for the person who spun and on the TV.
    await server.revealTree(true);
    expect((await server.myTree(me))!.plates[(await server.myTree(me))!.mine].spot).toMatch(/Lobi depan|Pantry/);
    expect((await server.treeBoard(id => `/foto/${id}`)).plates.every(item => item.spot !== null)).toBe(true);
  });

  it("records a spin once per draw, counts it for the TV when asked, and forgets it after a new draw", async () => {
    await server.saveTreeSetup({ sessionIds: [], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: [], baliIds: [] } });
    await server.drawTree();
    const me = { id: person(0, "L").id };
    expect((await server.myTree(me))!.spun).toBe(false);
    await server.recordSpin(me);
    await server.recordSpin(me);
    expect(fake.rows.filter(row => row.key.startsWith("pohon_p_"))).toHaveLength(1);
    expect(fake.rows.find(row => row.key.startsWith("pohon_p_"))!.key).toMatch(/^pohon_p_[0-9a-f]{32}$/);
    expect((await server.myTree(me))!.spun).toBe(true);
    expect((await server.treeAdminState()).stats.reduce((sum, stat) => sum + stat.spun, 0)).toBe(1);
    await server.setTreeShowCount(true);
    const counted = await server.treeBoard(id => `/foto/${id}`);
    expect(counted.showCount).toBe(true);
    expect(counted.plates.map(item => item.spun).sort()).toEqual([0, 1]);
    expect(counted.plates.reduce((sum, item) => sum + item.members.length, 0)).toBe(1);
    // Saving the setup keeps the switch.
    await server.saveTreeSetup({ sessionIds: [], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: [], baliIds: [] } });
    expect((await server.treeAdminState()).setup.showCount).toBe(true);
    await expect(server.recordSpin({ id: person(30, "L").id })).rejects.toThrow(/tidak ikut/);
    fake.rows = fake.rows.map(row => row.key === "pohon_hasil" ? { ...row, value: { ...(row.value as object), drawnAt: "2026-12-24T00:00:00.000Z" } } : row);
    server.forgetTree(); // the draw was changed behind this server's back (another instance): its memory lasts a few seconds
    expect((await server.myTree(me))!.spun).toBe(false);
  });

  it("runs a demo over the chosen people only, and puts everything back afterwards", async () => {
    const session = "11111111-1111-4111-8111-111111111111";
    await server.saveTreeSetup({ sessionIds: [session], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: [], baliIds: [] } });
    const me = { id: person(0, "L").id }, other = { id: person(1, "L").id };
    // A real draw with a real spin, already announced: the demo must not lose it.
    await server.drawTree();
    await server.recordSpin(other);
    await server.revealTree(true);
    const before = fake.rows.filter(row => row.key !== "pohon_demo").map(row => [row.key, JSON.stringify(row.value)]).sort();

    await server.startDemo([me.id, person(10, "P").id, person(30, "L").id]);
    const state = await server.treeAdminState();
    expect(state.demo?.names).toHaveLength(3);
    expect(state.stats.reduce((sum, stat) => sum + stat.size, 0)).toBe(2);
    expect(state.setup.revealed).toBe(false);
    expect(await server.myTree(me)).not.toBeNull();
    expect(await server.myTree(other)).toBeNull();
    expect([...await server.treeSessionsFor(other, [session])]).toEqual([]);
    await server.recordSpin(me);
    expect(fake.rows.some(row => row.key.startsWith("pohon_d_"))).toBe(true);
    await server.revealTree(true);
    // The real draw and the setup cannot change during the demo.
    await expect(server.drawTree()).rejects.toThrow(/Demo sedang berjalan/);
    await expect(server.resetTree()).rejects.toThrow(/Demo sedang berjalan/);
    await expect(server.saveTreeSetup({ sessionIds: [], spots, rules: { excludeCategories: [], excludeUnits: [], baliUnits: [], baliIds: [] } })).rejects.toThrow(/Demo sedang berjalan/);
    await expect(server.startDemo([me.id])).rejects.toThrow(/Demo sedang berjalan/);

    await server.endDemo();
    expect(fake.rows.map(row => [row.key, JSON.stringify(row.value)]).sort()).toEqual(before);
    const after = await server.treeAdminState();
    expect(after.demo).toBeNull();
    expect(after.setup.revealed).toBe(true);
    expect((await server.myTree(other))!.spun).toBe(true);
    await expect(server.endDemo()).rejects.toThrow(/Tidak ada demo/);
  });

  it("puts back an empty start after a demo, and refuses a demo of nobody who takes part", async () => {
    await server.saveTreeSetup({ sessionIds: [], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: [], baliIds: [] } });
    await server.startDemo([person(0, "L").id]);
    await server.endDemo();
    expect(fake.rows.map(row => row.key)).toEqual(["pohon_setup"]);
    await expect(server.startDemo([person(30, "L").id])).rejects.toThrow(/Pilih orang/);
    expect(fake.rows.map(row => row.key)).toEqual(["pohon_setup"]);
  });

  it("empties the results without touching the setup", async () => {
    const session = "11111111-1111-4111-8111-111111111111";
    await server.saveTreeSetup({ sessionIds: [session], spots, rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: [], baliIds: [] } });
    await server.drawTree();
    await server.recordSpin({ id: person(0, "L").id });
    await server.revealTree(true);
    await server.resetTree();
    expect(fake.rows.map(row => row.key)).toEqual(["pohon_setup"]);
    const after = await server.treeAdminState();
    expect([after.drawnAt, after.setup.revealed, after.setup.sessionIds]).toEqual([null, false, [session]]);
  });

  it("keeps Kantor Bali (Takshaka, DW too, plus anyone added) on the Bali spots only, every draw", async () => {
    fake.employees.push(person(32, "L", { category: "dw", business_unit: "TEE" }));
    const bali = [{ id: "depan-bali", name: "Depan Kantor Bali", capacity: 2, site: "bali" as const }, { id: "dalam-bali", name: "Dalam Kantor Bali", capacity: 1, site: "bali" as const }];
    const added = person(5, "L").id;
    await server.saveTreeSetup({ sessionIds: [], spots: [spots[0], { ...spots[1], capacity: 5 }, ...bali], rules: { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: ["TEE"], baliIds: [added] } });
    const state = await server.treeAdminState();
    expect([state.bali.total, state.bali.spots, state.pool.total, state.pool.excluded]).toEqual([3, 2, 11, 1]);
    const inBali = [person(31, "P").id, person(32, "L").id, added];
    for (let round = 0; round < 25; round += 1) {
      await server.drawTree();
      const { spotOf } = fake.rows.find(row => row.key === "pohon_hasil")!.value as { spotOf: Record<string, string> };
      for (const [id, spot] of Object.entries(spotOf)) expect(spot.endsWith("-bali")).toBe(inBali.includes(id));
      expect(Object.keys(spotOf)).toHaveLength(14);
      expect(spotOf[person(30, "L").id]).toBeUndefined();
    }
    // A Bali person's wheel holds the two Bali symbols only; a Yogyakarta one the two Yogyakarta symbols.
    const theirs = (await server.myTree({ id: inBali[0] }))!;
    expect(theirs.plates.map(item => item.plate.cookie)).toEqual(["boneka", "salju"]);
    expect((await server.myTree({ id: person(0, "L").id }))!.plates.map(item => item.plate.cookie)).toEqual(["jahe", "tongkat"]);
    await server.revealTree(true);
    const open = (await server.myTree({ id: inBali[0] }))!;
    expect(open.plates[open.mine].spot).toMatch(/Kantor Bali/);
  });

  it("refuses to draw without two spots, or to open before a draw", async () => {
    await server.saveTreeSetup({ sessionIds: [], spots: [spots[0]], rules: { excludeCategories: [], excludeUnits: [], baliUnits: [], baliIds: [] } });
    await expect(server.drawTree()).rejects.toThrow(/2 lokasi/);
    await server.saveTreeSetup({ sessionIds: [], spots, rules: { excludeCategories: [], excludeUnits: [], baliUnits: [], baliIds: [] } });
    await expect(server.revealTree(true)).rejects.toThrow(/Acak kelompok dulu/);
  });
});

describe("Christmas Tree Lighting (server): many phones asking together", () => {
  const rules = { excludeCategories: ["dw"], excludeUnits: ["TEE"], baliUnits: [], baliIds: [] };

  it("reads the rows once for sixty phones asking at the same moment, and a spin shows at once", async () => {
    await server.saveTreeSetup({ sessionIds: [], spots, rules });
    await server.drawTree();
    const me = { id: person(0, "L").id };
    server.forgetTree();
    fake.treeReads = 0; fake.spinReads = 0;
    const answers = await Promise.all(Array.from({ length: 60 }, () => server.myTree(me)));
    expect(answers.every(answer => answer?.spun === false)).toBe(true);
    expect(fake.treeReads).toBe(1);
    expect(fake.spinReads).toBe(1);
    // A later ask inside the few seconds of memory costs no read either.
    await server.myTree(me);
    expect(fake.spinReads).toBe(1);
    // A spin forgets it: the same person is seen as spun straight away.
    await server.recordSpin(me);
    expect((await server.myTree(me))!.spun).toBe(true);
  });

  it("shows the TV a spin straight after it is recorded, and does not move someone who spins twice", async () => {
    await server.saveTreeSetup({ sessionIds: [], spots, rules });
    await server.drawTree();
    await server.treeBoard(id => `/foto/${id}`);
    await server.recordSpin({ id: person(0, "L").id });
    await server.recordSpin({ id: person(10, "P").id });
    const first = fake.rows.find(row => row.key.startsWith("pohon_p_") && (row.value as { at: string }).at)!;
    const at = (first.value as { at: string }).at;
    await server.recordSpin({ id: person(0, "L").id });
    expect(fake.rows.filter(row => row.key.startsWith("pohon_p_")).map(row => (row.value as { at: string }).at)).toContain(at);
    const board = await server.treeBoard(id => `/foto/${id}`);
    expect(board.plates.reduce((sum, item) => sum + item.members.length, 0)).toBe(2);
  });
});
