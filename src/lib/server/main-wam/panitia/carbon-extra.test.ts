import { beforeEach, describe, expect, it, vi } from "vitest";

/* The panitia's extra entries: one pw_settings row each, Panitia WAM only, names never ids, nothing brought back. */

const table = vi.hoisted(() => ({ rows: new Map<string, unknown>(), error: null as null | { code?: string; message: string } }));
vi.mock("server-only", () => ({}));
vi.mock("../people", () => ({ mainWamPeople: async () => new Map([["id-dimas", { name: "Dimas" }]]), mainWamEventPeople: async () => ({ accounts: ["a", "b"] }) }));
vi.mock("./common", () => {
  const answer = (data: unknown) => Promise.resolve({ data: table.error ? null : data, error: table.error });
  return {
    limitPerPerson: async () => undefined,
    db: () => ({ from: () => ({
      select: () => ({ like: () => ({ limit: () => answer([...table.rows].map(([key, value]) => ({ key, value }))) }) }),
      insert: (row: { key: string; value: unknown }) => { if (!table.error) table.rows.set(row.key, row.value); return answer(null); },
      update: (row: { value: unknown }) => ({ eq: (_: string, key: string) => ({ select: () => { const there = table.rows.has(key); if (there) table.rows.set(key, row.value); return answer(there ? [{ key }] : []); } }) }),
      delete: () => ({ eq: (_: string, key: string) => { table.rows.delete(key); return answer(null); } }),
    }) }),
  };
});

import { addCarbonExtra, carbonExtraBoard, carbonExtras, changeCarbonExtra, removeCarbonExtra } from "./carbon-extra";

const as = (...roles: string[]) => ({ viewer: { id: "id-dimas", roles }, settings: {} }) as unknown as Parameters<typeof carbonExtraBoard>[0];
const NOW = new Date("2027-01-05T10:00:00+07:00");
const waste = { kind: "sampah", note: " Makan siang ", kg: 12.5 };
beforeEach(() => { table.rows.clear(); table.error = null; });

describe("Tambahan Jejak karbon", () => {
  it("adds, changes and removes an entry; the list names who wrote it and carries no id of a person", async () => {
    const added = await addCarbonExtra(as("panitia"), waste, NOW);
    expect(added).toMatchObject({ people: 2, storage: "ok", rows: [{ input: { kind: "sampah", note: "Makan siang", kg: 12.5 }, byName: "Dimas" }] });
    expect(JSON.stringify(added)).not.toContain("id-dimas");
    expect([...table.rows.keys()][0]).toMatch(/^mwx_[0-9a-f]{32}$/);
    const id = added.rows[0].id;
    expect((await changeCarbonExtra(as("panitia"), id, { ...waste, kg: 20 }, NOW)).rows).toMatchObject([{ id, input: { kg: 20 } }]);
    expect((await removeCarbonExtra(as("panitia"), id)).rows).toEqual([]);
    await expect(changeCarbonExtra(as("panitia"), id, waste, NOW)).rejects.toMatchObject({ status: 404 });
    expect(table.rows.size).toBe(0);
  });

  it("two entries added at once are both kept", async () => {
    await Promise.all([addCarbonExtra(as("panitia"), waste, NOW), addCarbonExtra(as("panitia"), waste, NOW)]);
    expect(table.rows.size).toBe(2);
  });

  it("does not exist for a peserta, a BOD or a Navigator WAM", async () => {
    for (const roles of [[], ["bod"], ["navigator"], ["admin"]]) {
      await expect(carbonExtraBoard(as(...roles))).rejects.toMatchObject({ status: 404 });
      await expect(addCarbonExtra(as(...roles), waste, NOW)).rejects.toMatchObject({ status: 404 });
      await expect(removeCarbonExtra(as(...roles), "0".repeat(32))).rejects.toMatchObject({ status: 404 });
    }
    expect(table.rows.size).toBe(0);
  });

  it("refuses a wrong entry and an id that could reach another row", async () => {
    await expect(addCarbonExtra(as("panitia"), { ...waste, kg: -1 }, NOW)).rejects.toMatchObject({ status: 422 });
    table.rows.set("minutes_rule", { keep: true });
    await expect(removeCarbonExtra(as("panitia"), "minutes_rule")).rejects.toMatchObject({ status: 422 });
    expect(table.rows.has("minutes_rule")).toBe(true);
  });

  it("a broken row counts for nothing, and a missing or failing table never throws to the estimate", async () => {
    table.rows.set(`mwx_${"a".repeat(32)}`, { input: { kind: "sampah", kg: "banyak" } });
    expect(await carbonExtras()).toEqual({ list: [], storage: "ok" });
    table.error = { code: "42P01", message: "relation does not exist" };
    expect(await carbonExtras()).toEqual({ list: [], storage: "waiting" });
    await expect(addCarbonExtra(as("panitia"), waste, NOW)).rejects.toMatchObject({ status: 503 });
    table.error = { message: "down" };
    expect(await carbonExtras()).toEqual({ list: [], storage: "error" });
  });
});
