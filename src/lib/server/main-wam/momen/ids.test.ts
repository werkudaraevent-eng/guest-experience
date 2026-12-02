import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MainWamContext } from "../gate";

/*
 * Fotoku's id list ("Pilih semua", "Unduh semua", keputusan 46) on the server without a database: one light query for the person's own photos,
 * newest first by (visible_at, id), 500 a page by the Fotoku cursor, the total on the first page; no tables yet = empty and not migrated.
 */

const ME = "11111111-1111-4111-8111-111111111111";
const uid = (n: number) => `00000000-0000-4000-8b00-${String(n).padStart(12, "0")}`;
const state = vi.hoisted(() => ({
  rows: [] as { id: string; owner_id: string; taken_at: string; visible_at: string }[],
  error: null as null | { code?: string; message?: string },
  calls: [] as { table: string; ops: [string, unknown[]][] }[],
}));
function chain(table: string) {
  const call = { table, ops: [] as [string, unknown[]][] };
  state.calls.push(call);
  const proxy: unknown = new Proxy({}, {
    get(_target, prop) {
      if (prop === "then") {
        return (resolve: (value: unknown) => void, reject: (error: unknown) => void) => {
          const limit = call.ops.find(([name]) => name === "limit")?.[1][0] as number | undefined;
          const head = call.ops.some(([name, args]) => name === "select" && (args[1] as { head?: boolean } | undefined)?.head);
          const mine = state.rows.filter(row => call.ops.every(([name, args]) => name !== "eq" || row[args[0] as "owner_id"] === args[1]));
          const sorted = [...mine].sort((a, b) => b.visible_at.localeCompare(a.visible_at) || b.id.localeCompare(a.id));
          const or = call.ops.find(([name]) => name === "or")?.[1][0] as string | undefined;
          const after = or ? sorted.filter(row => { const at = /visible_at\.lt\.([^,]+)/.exec(or)![1]; const id = /id\.lt\.([^)]+)/.exec(or)![1]; return row.visible_at < at || (row.visible_at === at && row.id < id); }) : sorted;
          return Promise.resolve(state.error ? { data: null, error: state.error } : head ? { data: null, error: null, count: mine.length } : { data: after.slice(0, limit ?? 1000), error: null }).then(resolve, reject);
        };
      }
      return (...args: unknown[]) => { call.ops.push([String(prop), args]); return proxy; };
    },
  });
  return proxy;
}
vi.mock("../../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: chain }) }));

const { listOwnIds } = await import("./ids");
const { decodeCursor } = await import("@/lib/main-wam/momen/filters");
const context = { viewer: { id: ME, roles: [], group: null } } as unknown as MainWamContext;
beforeEach(() => {
  state.calls = []; state.error = null;
  state.rows = [
    { id: uid(1), owner_id: ME, taken_at: "2027-01-05T03:00:00Z", visible_at: "2027-01-05T03:00:05.123456+00:00" },
    { id: uid(2), owner_id: ME, taken_at: "2027-01-05T03:01:00Z", visible_at: "2027-01-05T03:01:05.123456+00:00" },
    { id: uid(3), owner_id: "someone-else", taken_at: "2027-01-05T03:02:00Z", visible_at: "2027-01-05T03:02:05.123456+00:00" },
  ];
});

describe("listOwnIds", () => {
  it("lists only the person's own photos, any status, newest first, as ids and capture times; the total counts them", async () => {
    const list = await listOwnIds(context);
    expect(list).toEqual({ items: [{ id: uid(2), takenAt: "2027-01-05T03:01:00Z", bytes: null }, { id: uid(1), takenAt: "2027-01-05T03:00:00Z", bytes: null }], next: null, total: 2, migrated: true });
    const read = state.calls[0];
    expect(read.table).toBe("mw_photos");
    expect(read.ops).toContainEqual(["eq", ["owner_id", ME]]);
    expect(read.ops).toContainEqual(["select", ["id,taken_at,visible_at"]]);
  });

  it("pages by the Fotoku cursor, exactly as the database wrote the time (microseconds kept), the total on the first page only", async () => {
    state.rows = Array.from({ length: 503 }, (_, n) => ({ id: uid(n), owner_id: ME, taken_at: "2027-01-05T03:00:00Z", visible_at: new Date(Date.UTC(2027, 0, 5, 4, 0, 0) - n * 1000).toISOString().replace("Z", "123+00:00").replace(".000123", ".000123") }));
    const first = await listOwnIds(context);
    expect(first.items).toHaveLength(500);
    expect(first.total).toBe(503);
    const cursor = decodeCursor(first.next);
    expect(cursor).toMatchObject({ mode: "semua", id: first.items.at(-1)!.id });
    const second = await listOwnIds(context, { cursor: { at: cursor!.at!, id: cursor!.id! } });
    expect(second.items).toHaveLength(3);
    expect(second.next).toBeNull();
    expect(second.total).toBeNull();
    expect(new Set([...first.items, ...second.items].map(item => item.id)).size).toBe(503);
  });

  it("is empty and not migrated before the Momen tables exist (no error)", async () => {
    state.error = { code: "42P01", message: 'relation "public.mw_photos" does not exist' };
    expect(await listOwnIds(context)).toEqual({ items: [], next: null, total: null, migrated: false });
  });
});
