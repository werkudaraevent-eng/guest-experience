import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MainWamContext } from "./gate";

/*
 * Photos of rides outside the app's list, on the server: sent in two steps by a member, kept for the panitia, decided
 * once. An in-memory table and a stand-in storage; names are invented.
 */

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({ tables: {} as Record<string, Row[]>, missing: false, kind: "jpeg", removed: [] as string[], next: 1 }));

function builder(table: string) {
  let op = "select", values: Row = {}, head = false;
  const filters: ((row: Row) => boolean)[] = [];
  const chain: Record<string, unknown> = {
    select: (_columns: string, options?: { head?: boolean }) => { head = options?.head === true; return chain; },
    insert: (row: Row) => { op = "insert"; values = row; return chain; },
    update: (row: Row) => { op = "update"; values = row; return chain; },
    eq: (column: string, value: unknown) => { filters.push(row => row[column] === value); return chain; },
    order: () => chain, limit: () => chain,
    then: (resolve: (value: unknown) => void) => {
      if (table === "mw_free_photos" && state.missing) return resolve({ data: null, error: { code: "PGRST205", message: "mw_free_photos" }, count: null });
      const rows = (state.tables[table] ??= []);
      if (op === "insert") {
        if (rows.some(row => row.status !== "ditolak" && row.venue === values.venue && row.group_id === values.group_id && row.ride_key === values.ride_key)) return resolve({ data: null, error: { code: "23505", message: "unik" } });
        const row = { id: uuid(900 + state.next++), created_at: new Date(NOW).toISOString(), review_note: null, ...values };
        rows.push(row);
        return resolve({ data: [{ id: row.id }], error: null });
      }
      const hit = rows.filter(row => filters.every(test => test(row)));
      if (op === "update") hit.forEach(row => Object.assign(row, values));
      resolve({ data: head ? null : hit.map(row => ({ ...row })), error: null, count: hit.length });
    },
  };
  return chain;
}
function uuid(n: number) { return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`; }

vi.mock("server-only", () => ({}));
vi.mock("../supabase/admin", () => ({ createPrivilegedClient: () => ({ from: builder }) }));
vi.mock("../r2", () => ({
  isR2Configured: () => true, removeObjects: async (keys: string[]) => { state.removed.push(...keys); },
  presignUpload: async () => "https://r2.example/up", presignDownload: async (key: string) => `https://r2.example/view/${key}`, verifyUpload: async () => state.kind,
}));
vi.mock("@/lib/pra-wam/session-token", () => ({ praWamSecret: () => "s".repeat(40) }));
const HOURS = { startsAt: "2027-01-06T16:40:00+07:00", endsAt: "2027-01-06T19:40:00+07:00" };
vi.mock("./bingo-jam", () => ({ bingoHours: async () => HOURS, wahanaHours: async () => HOURS }));
vi.mock("./people", () => ({ mainWamPeople: async () => new Map([[uuid(11), { name: "Arunika" }]]) }));

const { confirmFreePhoto, freeQueue, freeView, freeWaiting, reviewFreePhoto, startFreePhoto } = await import("./foto-bebas");
const NOW = Date.parse("2027-01-06T17:30:00+07:00");
const GROUP = uuid(1);
const context = (group: string | null = GROUP, mode = "semua") => ({ viewer: { id: uuid(11), group: group && { id: group, number: 3, name: "SAMUDRA" } }, settings: { mode } }) as unknown as MainWamContext;
const send = async (name: string, now = NOW, who = context()) => {
  const { key, token } = await startFreePhoto(who, "bns", { name, size: 100 }, now);
  return confirmFreePhoto(who, "bns", { name, size: 100, key, token }, now);
};
const refusal = async (promise: Promise<unknown>) => promise.then(() => null, error => error.status as number);
const photos = () => state.tables.mw_free_photos;

beforeEach(() => {
  Object.assign(state, { missing: false, kind: "jpeg", removed: [], next: 1 });
  state.tables = {
    mw_free_photos: [], mw_groups: [{ id: GROUP, number: 3, name: "SAMUDRA" }],
    mw_bingo_cells: [{ title: "Naik Megamix", place_name: "Megamix" }],
    mw_wahana_rides: [{ name: "Volcano Coaster", active: true, is_reserve: false }, { name: "Cadangan", active: true, is_reserve: true }],
  };
});

describe("sending", () => {
  it("keeps the photo for the panitia and shows it to the kelompok, worth nothing yet", async () => {
    expect(await send("Kora Kora")).toMatchObject({ points: 0, photos: [{ name: "Kora Kora", sender: "Arunika", status: "ditinjau" }] });
    expect(photos()[0]).toMatchObject({ venue: "bns", group_id: GROUP, ride_key: "korakora" });
  });

  it("refuses a mission of the board, the same ride twice, the sixth photo, and outside the hours", async () => {
    expect(await refusal(send("Mega mix"))).toBe(409);
    for (const name of ["Satu", "Dua", "Tiga", "Empat"]) await send(name);
    expect(await refusal(send("satu"))).toBe(409);
    await send("Lima");
    expect(await refusal(send("Enam"))).toBe(409);
    photos().length = 0;
    expect(await refusal(send("Kora Kora", Date.parse("2027-01-06T10:00:00+07:00")))).toBe(409);
    expect(await refusal(send("Kora Kora", Date.parse("2027-01-06T10:00:00+07:00"), context(GROUP, "uji")))).toBeNull();
  });

  it("takes a ride in reserve at Jatim Park 1, not one on the list", async () => {
    expect(await refusal(startFreePhoto(context(), "jtp1", { name: "volcano coaster", size: 100 }, NOW))).toBe(409);
    expect(await refusal(startFreePhoto(context(), "jtp1", { name: "Cadangan", size: 100 }, NOW))).toBeNull();
  });

  it("refuses someone without a kelompok, a changed name, place or size, and a file that is not a JPEG", async () => {
    expect(await refusal(startFreePhoto(context(null), "bns", { name: "Kora Kora", size: 100 }, NOW))).toBe(403);
    const { key, token } = await startFreePhoto(context(), "bns", { name: "Kora Kora", size: 100 }, NOW);
    expect(await refusal(confirmFreePhoto(context(), "bns", { name: "Lain", size: 100, key, token }, NOW))).toBe(403);
    expect(await refusal(confirmFreePhoto(context(), "jtp1", { name: "Kora Kora", size: 100, key, token }, NOW))).toBe(403);
    expect(await refusal(confirmFreePhoto(context(), "bns", { name: "Kora Kora", size: 101, key, token }, NOW))).toBe(403);
    expect(await refusal(confirmFreePhoto(context(), "bns", { name: "Kora Kora", size: 100, key, token }, NOW + 16 * 60_000))).toBe(403);
    state.kind = "png";
    expect(await refusal(confirmFreePhoto(context(), "bns", { name: "Kora Kora", size: 100, key, token }, NOW))).toBe(422);
    expect(state.removed).toEqual([key]);
    expect(photos()).toEqual([]);
  });
});

describe("the panitia", () => {
  it("approve once, for 50 points; a second decision is refused", async () => {
    await send("Kora Kora");
    const [item] = (await freeQueue("bns"))!.items;
    expect(item).toMatchObject({ name: "Kora Kora", groupLabel: "Kelompok 3 SAMUDRA", sender: "Arunika" });
    expect((await freeQueue("jtp1"))!.items).toEqual([]);
    expect(await freeWaiting()).toEqual({ bns: 1, jtp1: 0 });
    expect((await reviewFreePhoto(context(), "bns", { id: item.id, status: "sah" }))!.items).toEqual([]);
    expect(await freeView(context(), "bns")).toMatchObject({ points: 50, photos: [{ status: "sah" }] });
    expect(await refusal(reviewFreePhoto(context(), "bns", { id: item.id, status: "ditolak", note: "x" }))).toBe(409);
  });

  it("take an approval back: no points, waiting again, and only once", async () => {
    await send("Kora Kora");
    const id = photos()[0].id as string;
    await reviewFreePhoto(context(), "bns", { id, status: "sah" });
    expect((await freeQueue("bns", "sah"))!.items.map(item => item.id)).toEqual([id]);
    expect((await reviewFreePhoto(context(), "bns", { id, status: "ditinjau" }))!.items.map(item => item.id)).toEqual([id]);
    expect((await freeQueue("bns", "sah"))!.items).toEqual([]);
    expect(await freeView(context(), "bns")).toMatchObject({ points: 0, photos: [{ status: "ditinjau" }] });
    expect(photos()[0]).toMatchObject({ reviewed_by: null, reviewed_at: null });
    expect(await refusal(reviewFreePhoto(context(), "bns", { id, status: "ditinjau" }))).toBe(409);
  });

  it("reject with a reason the kelompok reads, and the ride may be sent again", async () => {
    await send("Kora Kora");
    await reviewFreePhoto(context(), "bns", { id: photos()[0].id as string, status: "ditolak", note: "Foto buram." });
    expect(await freeView(context(), "bns")).toMatchObject({ points: 0, photos: [{ status: "ditolak", note: "Foto buram." }] });
    expect(await refusal(send("Kora Kora"))).toBeNull();
  });
});

it("stays away before the migration: nothing to show, 503 for a sender", async () => {
  state.missing = true;
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  expect([await freeView(context(), "bns"), await freeQueue("bns"), await freeWaiting()]).toEqual([null, null, { bns: 0, jtp1: 0 }]);
  expect(await refusal(startFreePhoto(context(), "bns", { name: "Kora Kora", size: 100 }, NOW))).toBe(503);
});
