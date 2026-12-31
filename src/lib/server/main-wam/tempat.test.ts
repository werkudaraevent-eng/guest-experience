import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearSharedReads } from "../shared-read";

/* Cerita tempat only adds to its screens: whatever is wrong with it, they get no venue instead of an error. */

type Answer = { data: unknown[] | null; error: { code?: string; message?: string } | null };
const state = vi.hoisted(() => ({ answer: { data: [], error: null } as unknown, filters: [] as unknown[], r2: true, signed: [] as string[] }));
vi.mock("../supabase/admin", () => ({ createPrivilegedClient: () => {
  const query = { select: () => query, eq: (...args: unknown[]) => { state.filters.push(args); return query; }, order: () => query, limit: async () => state.answer };
  return { from: () => query };
} }));
vi.mock("../r2", () => ({ isR2Configured: () => state.r2, presignDownload: async (key: string) => { state.signed.push(key); return `https://r2/${key}?${state.signed.length}`; } }));
const { loadVenues } = await import("./tempat");

const row = (id: string, over: object = {}) => ({ id, name: id, address: null, map_place_id: "hotel", aliases: [], about: "Taman.", reason: "Dekat.", facts: [{ label: "Masuk", value: "Gratis" }], photos: [{ key: `${id}.jpg`, caption: "Gerbang", credit: null, width: 4, height: 3 }], ...over });
const answer = (value: Answer) => { state.answer = value; };
beforeEach(() => { clearSharedReads(); state.filters = []; state.signed = []; state.r2 = true; vi.spyOn(console, "warn").mockImplementation(() => {}); vi.spyOn(console, "error").mockImplementation(() => {}); });

describe("loadVenues", () => {
  it("asks only for published venues and signs their photos", async () => {
    answer({ data: [row("bns")], error: null });
    const [venue] = await loadVenues();
    expect(state.filters).toEqual([["published", true]]);
    expect(venue).toMatchObject({ id: "bns", mapPlaceId: "hotel", photos: [{ src: "https://r2/bns.jpg?1", caption: "Gerbang" }] });
    expect(JSON.stringify(venue)).not.toContain('"key"');
  });
  it("gives a photo the same address again, so the phone does not fetch it twice", async () => {
    answer({ data: [row("pasar")], error: null });
    const first = await loadVenues(); clearSharedReads(); const second = await loadVenues();
    expect(second[0].photos[0].src).toBe(first[0].photos[0].src);
    expect(state.signed).toEqual(["pasar.jpg"]);
  });
  it("leaves out a row it cannot read and keeps the others", async () => {
    answer({ data: [row("rusak", { about: null }), row("hotel")], error: null });
    expect((await loadVenues()).map(venue => venue.id)).toEqual(["hotel"]);
  });
  it("shows a venue without photos when the storage is not set up", async () => {
    state.r2 = false; answer({ data: [row("stasiun")], error: null });
    expect((await loadVenues())[0].photos).toEqual([]);
  });
  it("is empty before the migration and when the database does not answer", async () => {
    answer({ data: null, error: { code: "PGRST205", message: "Could not find the table 'public.mw_venues'" } });
    expect(await loadVenues()).toEqual([]);
    clearSharedReads(); answer({ data: null, error: { code: "57014", message: "timeout" } });
    expect(await loadVenues()).toEqual([]);
  });
});
