import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { SHEET_TILE_PX } from "@/lib/main-wam/momen/mosaic-stages";
import type { MainWamContext } from "../gate";

/*
 * The Mozaik of every photo (migration 202612290070), without a database: what a phone gets (sheets, numbers, whose), a photo
 * taken in (its small copy), storage that cannot be reached, a sheet's picture, and a photo behind the Mozaik that has since been hidden.
 */

type Row = Record<string, unknown>;
let tables: Record<string, Row[]> = {};
let pending: Row[] = [];
let mark = "sidik-1";
let waiting = false;
let rpc: { name: string; args: Row }[] = [];
let files: Record<string, Uint8Array> = {};

vi.mock("../../supabase/admin", () => ({
  createPrivilegedClient: () => ({
    from: (table: string) => {
      const tests: ((row: Row) => boolean)[] = [];
      const rows = () => (tables[table] ?? []).filter(row => tests.every(test => test(row)));
      const chain = {
        select: () => chain, order: () => chain,
        eq: (column: string, value: unknown) => { tests.push(row => row[column] === value); return chain; },
        not: (column: string) => { tests.push(row => row[column] !== null); return chain; },
        gte: (column: string, value: number) => { tests.push(row => Number(row[column]) >= value); return chain; },
        lt: (column: string, value: number) => { tests.push(row => Number(row[column]) < value); return chain; },
        range: (from: number, to: number) => Promise.resolve({ data: rows().slice(from, to + 1), error: null }),
        maybeSingle: () => Promise.resolve({ data: rows()[0] ?? null, error: null }),
        then: (done: (answer: unknown) => unknown) => Promise.resolve({ data: rows(), error: null }).then(done),
      };
      return chain;
    },
    rpc: (name: string, args: Row) => {
      rpc.push({ name, args });
      const data = name === "mw_mosaic_mark" ? mark : name === "mw_mosaic_sync" ? waiting : name === "mw_mosaic_pending" ? pending : name === "mw_mosaic_add" ? (args.p_items as Row[]).length : null;
      return Promise.resolve({ data, error: null });
    },
  }),
}));
vi.mock("../../r2", () => ({ isR2Configured: () => true, readObject: async (key: string) => (files[key] ? { bytes: files[key], type: "image/jpeg" } : null) }));
vi.mock("../people", () => ({ mainWamPeople: async () => new Map([["ani", { id: "ani", name: "Ani", photo: null }]]) }));
vi.mock("../demo-momen", () => ({ demoMosaic: async () => null }));
vi.mock("./storage", async original => ({ ...(await original<object>()), viewAddress: async (key: string, _size: string, _now: number, name?: string) => `https://r2/${key}${name ? `?${name}` : ""}` }));
const later: (() => unknown)[] = [];
vi.mock("next/server", () => ({ after: (work: () => unknown) => { later.push(work); } }));

const items = await import("./mosaic-items");
const mosaic = await import("./mosaic");
const context = { viewer: { id: "ani" }, settings: { modules: { mozaik: true }, moduleConfig: { mozaik: { columns: 60, rows: 40 } }, theme: { images: {} }, event: { name: "WAM 2026" } } } as unknown as MainWamContext;
const picture = async (colour: string) => new Uint8Array(await sharp({ create: { width: 300, height: 200, channels: 3, background: colour } }).jpeg().toBuffer());
const item = (seq: number, over: Row = {}): Row => ({ id: `item-${seq}`, source: "bingo", source_id: `asal-${seq}`, owner_id: "budi", seq, lum: 100, tile: null, ...over });

beforeEach(() => { tables = {}; pending = []; waiting = false; rpc = []; files = {}; later.length = 0; mark = `sidik-${Math.random()}`; });

describe("the Mozaik of every photo", () => {
  it("sends each photo's number and the sheets they are on, a Momen photo by its own id, the goal of 2.016 and the small first grid", async () => {
    tables.mw_mosaic_items = [item(0, { source: "momen", source_id: "foto-momen", owner_id: "ani" }), item(1), item(250, { source: "fotografer", owner_id: null })];
    const manifest = await mosaic.mosaicManifest(context);
    expect(manifest).toMatchObject({ columns: 29, rows: 19, filled: 3, total: 2016, people: 2, mine: 1, complete: false, migrated: true });
    expect(manifest.tiles[0]).toMatchObject({ id: "foto-momen", seq: 0, mine: true, src: null });
    expect(manifest.tiles[0].other).toBeUndefined();
    expect(manifest.tiles[1]).toMatchObject({ id: "item-1", seq: 1, mine: false, other: true });
    // The first photos fill the letters.
    expect(manifest.tiles.slice(0, 2).every(tile => manifest.cells[tile.cell] !== ".")).toBe(true);
    expect(new Set(manifest.tiles.map(tile => tile.cell)).size).toBe(3);
    expect(manifest.sheets).toHaveLength(3);
    expect(manifest.sheets![1]).toBeNull();
    expect(manifest.sheets![2]).toMatch(/\/mozaik\/lembar\/2\?v=[0-9a-f]{16}$/);
    // The old table is no longer asked.
    expect(rpc.some(call => call.name === "mw_mosaic_place" || call.name === "mw_mosaic_version")).toBe(false);
  });

  it("only the sheet whose photos changed gets a new address", async () => {
    tables.mw_mosaic_items = [item(0), item(150)];
    const before = await mosaic.mosaicManifest(context);
    tables.mw_mosaic_items = [item(0), item(150), item(151)];
    const { clearSharedReads } = await import("../../shared-read");
    clearSharedReads(); mark = "sidik-lain";
    const next = await mosaic.mosaicManifest(context);
    expect(next.version).not.toBe(before.version);
    expect(next.sheets![0]).toBe(before.sheets![0]);
    expect(next.sheets![1]).not.toBe(before.sheets![1]);
  });

  it("takes a waiting photo in with a 64 px copy and its lightness; one that cannot be read is put aside", async () => {
    files = { gelap: await picture("#101010"), terang: await picture("#f0f0f0"), rusak: new Uint8Array([1, 2, 3]) };
    pending = ["gelap", "terang", "rusak", "hilang"].map((key, n) => ({ source: "bebas", source_id: `s${n}`, owner_id: "ani", file_key: key }));
    expect(await items.takeIn(300)).toBe(4);
    const sent = rpc.find(call => call.name === "mw_mosaic_add")!.args.p_items as { tile: string | null; lum: number }[];
    expect(await sharp(Buffer.from(sent[0].tile!, "base64")).metadata()).toMatchObject({ width: SHEET_TILE_PX, height: SHEET_TILE_PX, format: "jpeg" });
    expect(sent[0].lum).toBeLessThan(40);
    expect(sent[1].lum).toBeGreaterThan(220);
    expect(sent.slice(2).map(row => row.tile)).toEqual([null, null]);
  });

  it("gives a Momen card of words only no place; a photo and the same colour from a game keep theirs", async () => {
    const words = '<svg width="1080" height="1350"><rect width="1080" height="1350" fill="#B82A14"/><rect x="180" y="500" width="720" height="60" fill="#FFF8F2"/><rect x="240" y="620" width="600" height="60" fill="#FFF8F2"/></svg>';
    files = { kartu: new Uint8Array(await sharp(Buffer.from(words)).jpeg().toBuffer()), foto: await picture("#5577aa") };
    pending = [["momen", "kartu"], ["momen", "foto"], ["bingo", "kartu"]].map(([source, key], n) => ({ source, source_id: `s${n}`, owner_id: "ani", file_key: key }));
    await items.takeIn(300);
    const sent = rpc.find(call => call.name === "mw_mosaic_add")!.args.p_items as { tile: string | null }[];
    expect(sent.map(row => row.tile !== null)).toEqual([false, true, true]);
  });

  it("measures lightness as the eye does, not by one colour: red is dark, green is light", async () => {
    const [red, green] = await Promise.all(["#ff0000", "#00ff00"].map(async colour => (await items.smallCopy(await picture(colour)))!.lum));
    expect(red).toBeLessThan(70);
    expect(green).toBeGreaterThan(165);
  });

  it("puts nothing aside when the storage cannot be reached at all", async () => {
    pending = [{ source: "bebas", source_id: "s", owner_id: "ani", file_key: "hilang" }];
    expect(await items.takeIn(300)).toBe(0);
    expect(rpc.some(call => call.name === "mw_mosaic_add")).toBe(false);
  });

  it("draws a sheet: each photo in its place, nothing for a sheet without photos", async () => {
    const red = (await items.smallCopy(await picture("#ff0000")))!, blue = (await items.smallCopy(await picture("#0000ff")))!;
    tables.mw_mosaic_items = [item(100, { tile: red.tile }), item(112, { tile: blue.tile })];
    const sheet = (await items.mosaicSheet(1, "aaaaaaaa"))!;
    const { data, info } = await sharp(sheet).raw().toBuffer({ resolveWithObject: true });
    const at = (x: number, y: number) => [...data.subarray((y * info.width + x) * 3, (y * info.width + x) * 3 + 3)];
    expect([info.width, info.height]).toEqual([640, 640]);
    expect(at(32, 32)[0]).toBeGreaterThan(200); expect(at(32, 32)[2]).toBeLessThan(60);
    expect(at(2 * 64 + 32, 64 + 32)[2]).toBeGreaterThan(200);
    expect(await items.mosaicSheet(7, "bbbbbbbb")).toBeNull();
  });

  it("gives the zoomed-in canvas a light copy: made here for a game's photo, the album's own small files for a photographer's", async () => {
    files = { "main-wam/bingo/besar.jpg": new Uint8Array(await sharp({ create: { width: 1280, height: 1600, channels: 3, background: "#884422" } }).jpeg().toBuffer()) };
    tables.mw_mosaic_items = [item(0), item(1, { source: "fotografer", owner_id: null })];
    tables.mw_mosaic_sources = [{ source: "bingo", source_id: "asal-0" }, { source: "fotografer", source_id: "asal-1" }];
    tables.mw_bingo_submissions = [{ id: "asal-0", file_key: "main-wam/bingo/besar.jpg", created_at: "2027-01-06T13:00:00Z", cell: null }];
    tables.mw_photographer_photos = [{ id: "asal-1", file_key: "b", medium_key: "m", thumb_key: "t", created_at: "2027-01-06T13:00:00Z", album: null, by: { name: "Rina" } }];
    const small = await items.mosaicPhotoView("item-0", "kecil");
    expect("bytes" in small && await sharp(small.bytes).metadata()).toMatchObject({ width: 384, height: 480 });
    expect(await items.mosaicPhotoView("item-0", "sedang")).toMatchObject({ address: "https://r2/main-wam/bingo/besar.jpg" });
    expect(await items.mosaicPhotoView("item-1", "kecil")).toMatchObject({ address: "https://r2/t" });
    expect(await items.mosaicPhotoView("item-1", "sedang")).toMatchObject({ address: "https://r2/m" });
    tables.mw_mosaic_sources = [];
    await expect(items.mosaicPhotoView("item-0", "kecil")).rejects.toMatchObject({ status: 404 });
  });

  it("opens a game's photo with who sent it and of what, and answers 404 once it may not be shown", async () => {
    tables.mw_mosaic_items = [item(0, { owner_id: "ani" })];
    tables.mw_mosaic_sources = [{ source: "bingo", source_id: "asal-0" }];
    tables.mw_bingo_submissions = [{ id: "asal-0", file_key: "main-wam/bingo/x.jpg", created_at: "2027-01-06T13:00:00Z", cell: { title: "Rumah Hantu" } }];
    expect(await items.mosaicPhotoDetail(context.viewer, "item-0")).toEqual({ id: "item-0", owner: { name: "Ani" }, mine: true, sessionTitle: "Rumah Hantu", takenAt: "2027-01-06T13:00:00Z" });
    expect((await items.mosaicPhotoAddress("item-0")).address).toBe("https://r2/main-wam/bingo/x.jpg");
    tables.mw_mosaic_sources = [];
    await expect(items.mosaicPhotoDetail(context.viewer, "item-0")).rejects.toMatchObject({ status: 404 });
    await expect(items.mosaicPhotoAddress("item-0")).rejects.toMatchObject({ status: 404 });
  });
});
