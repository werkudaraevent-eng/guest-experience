import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * A welcome's own setting (Edit lanjutan) lives in the row's `extra`, with whatever else the row
 * remembers, and needs no migration. The database is a small recording stand-in: what the store
 * reads, and what it writes.
 */
const fake = vi.hoisted(() => {
  const state = { items: [] as Record<string, unknown>[], extra: null as Record<string, unknown> | null, writes: [] as { op: "insert" | "update"; value: Record<string, unknown> }[] };
  const builder = () => {
    let mode: "read" | "insert" | "update" = "read";
    const chain: Record<string, unknown> = {
      select: () => chain, order: () => chain, eq: () => chain,
      insert: (value: Record<string, unknown>) => { state.writes.push({ op: "insert", value }); mode = "insert"; return chain; },
      update: (value: Record<string, unknown>) => { state.writes.push({ op: "update", value }); mode = "update"; return chain; },
      maybeSingle: async () => ({ data: { extra: state.extra }, error: null }),
      then: (resolve: (result: unknown) => unknown) => resolve(mode === "update" ? { data: [{ id: "x" }], error: null } : mode === "insert" ? { data: null, error: null } : { data: state.items, error: null }),
    };
    return chain;
  };
  return { state, client: { from: () => builder() } };
});
vi.mock("../supabase/admin", () => ({ createPrivilegedClient: () => fake.client, createPublicClient: () => fake.client }));

import { createItem, updateItem } from "./tv";

beforeEach(() => { fake.state.items = []; fake.state.extra = null; fake.state.writes = []; });
const lastWrite = () => fake.state.writes.at(-1)!;

describe("a welcome's own setting, as the store keeps it", () => {
  it("keeps up/down and size in the row's extra, next to what else the row remembers", async () => {
    fake.state.extra = { call: "Bu Contoh", cut: true };
    await updateItem("a", { shift: -6, scale: 110 });
    expect(lastWrite()).toEqual({ op: "update", value: { extra: { call: "Bu Contoh", cut: true, shift: -6, scale: 110 } } });
  });

  it("drops a value that went back to the layout's own, and keeps the other", async () => {
    fake.state.extra = { shift: -6, scale: 110 };
    await updateItem("a", { shift: 0 });
    expect(lastWrite().value.extra).toEqual({ scale: 110 });
    await updateItem("a", { scale: 100 });
    expect(lastWrite().value.extra).toEqual({ shift: -6 });
  });

  it("keeps a value inside its range, whatever arrives", async () => {
    await updateItem("a", { shift: 99, scale: 5 });
    expect(lastWrite().value.extra).toEqual({ shift: 15, scale: 80 });
  });

  it("changes nothing else about the row, and does not touch extra when the setting is not in the change", async () => {
    fake.state.extra = { shift: 3 };
    await updateItem("a", { seconds: 20, design: "polos" });
    expect(lastWrite().value).toEqual({ seconds: 20, design: "polos" });
  });

  it("is kept with a typed guest as the guest is made, and nothing is kept for the layout's own", async () => {
    await createItem({ kind: "tamu", title: "Contoh Satu", body: "", shift: -5, scale: 110 });
    expect(lastWrite()).toMatchObject({ op: "insert", value: { kind: "tamu", title: "Contoh Satu", extra: { shift: -5, scale: 110 } } });
    await createItem({ kind: "tamu", title: "Contoh Dua", body: "", shift: 0, scale: 100 });
    expect(lastWrite().value).not.toHaveProperty("extra");
    await createItem({ kind: "tamu", title: "Contoh Tiga", body: "" });
    expect(lastWrite().value).not.toHaveProperty("extra");
  });

  it("is not kept with any other kind of row made", async () => {
    await createItem({ kind: "teks", title: "Rapat", body: "Pindah", shift: -5, scale: 110 });
    expect(lastWrite().value).not.toHaveProperty("extra");
  });
});
