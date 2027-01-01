import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { sampleVenues } from "@/lib/main-wam/admin/sample-venues";
import type { VenueContent } from "@/lib/main-wam/admin/tempat";

/* Tempat dan hotel on the server: one row at a time, never over somebody else's change, never another private file. */

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], error: null as unknown, updates: [] as Record<string, unknown>[], race: false, put: [] as { key: string; bytes: Uint8Array; type: string }[], cleared: 0 }));
vi.mock("./common", async importOriginal => ({ ...(await importOriginal<object>()), db: () => ({ from: () => {
  const filters: [string, unknown][] = []; let patch: Row | null = null;
  const found = () => state.rows.filter(row => filters.every(([key, value]) => row[key] === value));
  const query = {
    select: () => patch ? Promise.resolve((() => {
      if (state.race) { state.rows[0].updated_at = "orang lain"; }
      const hit = found(); hit.forEach(row => Object.assign(row, patch)); if (hit.length) state.updates.push(patch!);
      return { data: hit, error: null };
    })()) : query,
    update: (value: Row) => { patch = value; return query; },
    eq: (key: string, value: unknown) => { filters.push([key, value]); return query; },
    order: () => query,
    insert: async (value: Row) => { if (state.rows.some(row => row.id === value.id)) return { error: { code: "23505" } }; state.rows.push({ ...value, map_place_id: null, updated_at: V1 }); return { error: null }; },
    limit: async () => ({ data: state.error ? null : state.rows, error: state.error }),
    maybeSingle: async () => ({ data: found()[0] ? { ...found()[0] } : null, error: state.error }),
  };
  return query;
} }) }));
vi.mock("../../config", async importOriginal => ({ ...(await importOriginal<object>()), isSupabaseConfigured: () => true }));
vi.mock("../../r2", () => ({ isR2Configured: () => true, putObject: async (key: string, bytes: Uint8Array, type: string) => { state.put.push({ key, bytes, type }); } }));
vi.mock("../tempat", () => ({ VENUE_COLUMNS: "id", clearVenues: () => { state.cleared += 1; }, venuePhotoUrl: async (key: string) => `https://r2/${key}` }));
const { addVenue, addVenuePhoto, adminVenues, saveVenue } = await import("./tempat");

const V1 = "2026-12-31T09:00:00.123456+00:00";
const content = (index: number, over: Partial<VenueContent> = {}): VenueContent => {
  const { published, name, address, aliases, about, reason, facts, photos, sections } = sampleVenues()[index];
  return { published, name, address, aliases, about, reason, facts, photos, sections, ...over };
};
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  Object.assign(state, { error: null, updates: [], race: false, put: [], cleared: 0,
    rows: sampleVenues().map(({ version, hotel, ...venue }) => ({ ...venue, map_place_id: hotel ? "hotel" : null, updated_at: version })) });
});

describe("adminVenues", () => {
  it("gives hidden venues and held photos too, with where each photo opens", async () => {
    const board = await adminVenues();
    expect(board.venues.map(venue => [venue.id, venue.published, venue.hotel])).toEqual([["contoh", true, false], ["hotel-contoh", true, true], ["tanpa-foto", false, false]]);
    expect(board.venues[0].photos[1].from).toBe("2027-01-05T18:00:00+07:00");
    expect(board.links["main-wam/tempat/makan.jpg"]).toBe("https://r2/main-wam/tempat/makan.jpg");
  });
  it("names a row it cannot read, and waits before the migration", async () => {
    state.rows[2].about = null;
    expect(await adminVenues()).toMatchObject({ broken: ["tanpa-foto"], migrated: true });
    state.error = { code: "PGRST205", message: "Could not find the table 'public.mw_venues'" };
    expect(await adminVenues()).toMatchObject({ venues: [], migrated: false });
  });
});

describe("saveVenue", () => {
  it("saves the texts, keeps the held photo held, and refreshes the participants' copy", async () => {
    const board = await saveVenue("contoh", { version: V1, venue: content(0, { name: "Nama Baru", about: "Deskripsi baru." }) });
    expect(state.updates[0]).toMatchObject({ name: "Nama Baru", about: "Deskripsi baru.", aliases: ["Contoh", "Tempat Contoh"] });
    expect(state.updates[0]).not.toHaveProperty("map_place_id");
    expect(board.venues[0].photos[1].from).toBe("2027-01-05T18:00:00+07:00");
    expect(board.venues[0].version).not.toBe(V1);
    expect(state.cleared).toBe(1);
  });
  it("never writes over a change somebody else made, before or during the save", async () => {
    await expect(saveVenue("contoh", { version: "lama", venue: content(0) })).rejects.toMatchObject({ status: 409 });
    state.race = true;
    await expect(saveVenue("contoh", { version: V1, venue: content(0) })).rejects.toMatchObject({ status: 409 });
    expect(state.updates).toEqual([]);
  });
  it("refuses a photo that is not the venue's own nor an upload, and parts on a venue that is not the hotel", async () => {
    const photo = { ...content(0).photos[0], key: "main-wam/momen/rahasia.jpg" };
    await expect(saveVenue("contoh", { version: V1, venue: content(0, { photos: [photo] }) })).rejects.toMatchObject({ status: 422 });
    await expect(saveVenue("contoh", { version: V1, venue: content(0, { sections: content(1).sections }) })).rejects.toMatchObject({ status: 422 });
    await expect(saveVenue("tidak-ada", { version: V1, venue: content(0) })).rejects.toMatchObject({ status: 404 });
    await saveVenue("contoh", { version: V1, venue: content(0, { photos: [{ ...photo, key: "main-wam/tempat/0b9f7c1e-1111-4222-8333-444455556666.jpg" }] }) });
    expect(state.updates).toHaveLength(1);
  });
});

describe("addVenue", () => {
  it("adds it at the end, hidden, with an id from its name", async () => {
    state.rows.forEach((row, index) => { row.sort = index * 10; });
    const board = await addVenue(content(2, { name: "Warung Baru", aliases: ["Warung Baru", "Warung"] }));
    expect(state.rows[3]).toMatchObject({ id: "warung-baru", sort: 30, published: false, aliases: ["Warung"], sections: [] });
    expect(board.venues.map(venue => venue.id)).toContain("warung-baru");
    expect(state.cleared).toBe(1);
  });
  it("refuses a name another place answers to, another private file, and hotel parts", async () => {
    await expect(addVenue(content(2, { name: "contoh" }))).rejects.toMatchObject({ status: 409, message: expect.stringContaining("Tempat Contoh") });
    await expect(addVenue(content(0, { name: "Lain", aliases: [] }))).rejects.toMatchObject({ status: 422 });
    await expect(addVenue(content(1, { name: "Lain", photos: [] }))).rejects.toMatchObject({ status: 422 });
    expect(state.rows).toHaveLength(3);
  });
});

describe("addVenuePhoto", () => {
  it("stores a smaller JPEG without the camera's data, on white where it was see-through", async () => {
    const png = await sharp({ create: { width: 2400, height: 1200, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
    const photo = await addVenuePhoto(new Uint8Array(png));
    expect(photo).toMatchObject({ width: 2000, height: 1000, src: `https://r2/${photo.key}` });
    expect(photo.key).toMatch(/^main-wam\/tempat\/[0-9a-f-]{36}\.jpg$/);
    const stored = sharp(Buffer.from(state.put[0].bytes));
    expect((await stored.metadata()).exif).toBeUndefined();
    expect((await stored.stats()).channels[0].min).toBeGreaterThan(250);
  });
  it("refuses what is not a photo", async () => {
    await expect(addVenuePhoto(new TextEncoder().encode("%PDF-1.7 bukan foto"))).rejects.toMatchObject({ status: 415 });
    expect(state.put).toEqual([]);
  });
});
