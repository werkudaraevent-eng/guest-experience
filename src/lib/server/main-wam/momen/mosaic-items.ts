import "server-only";
import { after } from "next/server";
import { MOSAIC_GOAL, SHEET_SIDE, SHEET_TILE_PX, SHEET_TILES, sheetOf, sheetSpot } from "@/lib/main-wam/momen/mosaic-stages";
import { TEXT_CARD_PRESETS } from "@/lib/main-wam/momen/text-card";
import { photoFileName } from "@/lib/main-wam/unduh/names";
import type { PhotoDetail } from "@/lib/main-wam/momen/types";
import { ServiceError } from "../../config";
import { databaseError } from "../../http";
import { readAllPages, withRange } from "../../postgrest";
import { isR2Configured, readObject } from "../../r2";
import { sharedRead } from "../../shared-read";
import { createPrivilegedClient } from "../../supabase/admin";
import { mwMissing, type DbError } from "../errors";
import type { MainWamViewer } from "@/lib/main-wam/types";
import { mainWamPeople } from "../people";
import { redirectSeconds, viewAddress } from "./storage";

/*
 * The photos of the Mozaik (migration 202612290070): from Momen, the photo missions, the games and the photographers' albums.
 * The database says which photos may be in it; here each new one gets a 64 px copy, kept in its row, and the copies go to the
 * phone in sheets of 100. The work runs after the answer (`after`), a few photos at a time, so opening the Mozaik never waits.
 */

const db = () => createPrivilegedClient();
export type MosaicItemRow = { id: string; source: string; source_id: string; owner_id: string | null; seq: number; lum: number };
type PendingRow = { source: string; source_id: string; owner_id: string | null; file_key: string };

/** Photos made ready in one go: small enough for one request's time, enough to take in an album of 500 in some minutes. */
export const INTAKE_BATCH = 40;
const INTAKE_AT_ONCE = 8;
let working = false;

/** Takes out photos that may no longer be in it and says whether others wait. */
export async function syncItems(minAgeSeconds: number): Promise<{ waiting: boolean }> {
  const { data, error } = await db().rpc("mw_mosaic_sync", { p_goal: MOSAIC_GOAL, p_min_age_seconds: minAgeSeconds });
  if (error) databaseError({ message: error.message ?? "", code: error.code });
  itemsMark.clear();
  return { waiting: data === true };
}

/** The fingerprint of what is in it, the same for everyone (kept 5 seconds); null before the migration. */
export const itemsMark = sharedRead(async (): Promise<string | null> => {
  const { data, error } = await db().rpc("mw_mosaic_mark");
  if (error) { if (mwMissing(error as DbError)) return null; databaseError({ message: error.message ?? "", code: error.code }); }
  return String(data ?? "");
});

/** Every photo in it, by number. Read once per fingerprint and always after it, so the photos are never older than the version sent with them. */
let kept: { mark: string; answer: Promise<MosaicItemRow[]> } | null = null;
export function mosaicItems(mark: string): Promise<MosaicItemRow[]> {
  if (kept?.mark === mark) return kept.answer;
  const mine = { mark, answer: readItems() };
  kept = mine;
  mine.answer.catch(() => { if (kept === mine) kept = null; });
  return mine.answer;
}
async function readItems(): Promise<MosaicItemRow[]> {
  const { data, error } = await readAllPages<MosaicItemRow>((from, to) =>
    withRange(db().from("mw_mosaic_items").select("id,source,source_id,owner_id,seq,lum").not("seq", "is", null).order("seq"), from, to), MOSAIC_GOAL);
  if (error) databaseError({ message: error.message ?? "", code: error.code });
  return data ?? [];
}

/** The small copy of a picture (its middle, as the canvas crops the sharp one that takes its place when zoomed in) and how light it is (0 to 255); null when the bytes are not a picture. */
export async function smallCopy(bytes: Uint8Array): Promise<{ tile: string; lum: number } | null> {
  try {
    const sharp = (await import("sharp")).default;
    const small = await sharp(Buffer.from(bytes)).rotate().resize(SHEET_TILE_PX, SHEET_TILE_PX, { fit: "cover" }).flatten({ background: "#ffffff" }).jpeg({ quality: 82 }).toBuffer();
    // stats() looks at the picture given, not at what the pipeline makes of it: so the lightness is worked out from its colours.
    const [red, green, blue] = (await sharp(small).stats()).channels.map(channel => channel.mean);
    return { tile: small.toString("base64"), lum: Math.round(0.2126 * red + 0.7152 * (green ?? red) + 0.0722 * (blue ?? red)) };
  } catch { return null; }
}

/** How near a pixel must be to a card's ground, per channel, and how much of the picture must be: a card is mostly ground, a photo has little of one exact colour. */
const CARD_NEAR = 14, CARD_SHARE = 0.5;
const CARD_GROUNDS = TEXT_CARD_PRESETS.map(preset => [1, 3, 5].map(at => parseInt(preset.bg.slice(at, at + 2), 16)));

/** Whether a small copy is a card of words only (Momen, mode Teks), told by its ground: the row does not say so. */
export async function isTextCard(tile: string): Promise<boolean> {
  const sharp = (await import("sharp")).default;
  const { data, info } = await sharp(Buffer.from(tile, "base64")).removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  const near = CARD_GROUNDS.map(() => 0);
  for (let at = 0; at < data.length; at += info.channels)
    CARD_GROUNDS.forEach((ground, card) => { if (ground.every((value, channel) => Math.abs(data[at + channel] - value) <= CARD_NEAR)) near[card]++; });
  return Math.max(...near) / (info.width * info.height) >= CARD_SHARE;
}

/** Makes the next photos ready and puts them in; the number put in. */
export async function takeIn(minAgeSeconds: number): Promise<number> {
  const { data, error } = await db().rpc("mw_mosaic_pending", { p_goal: MOSAIC_GOAL, p_limit: INTAKE_BATCH, p_min_age_seconds: minAgeSeconds });
  if (error) throw error;
  const rows = (data ?? []) as PendingRow[];
  const ready: { source: string; source_id: string; owner_id: string | null; tile: string | null; lum: number }[] = [];
  let read = 0;
  for (let at = 0; at < rows.length; at += INTAKE_AT_ONCE) {
    ready.push(...await Promise.all(rows.slice(at, at + INTAKE_AT_ONCE).map(async row => {
      const file = await readObject(row.file_key).catch(() => null);
      if (file) read++;
      const copy = file ? await smallCopy(file.bytes) : null;
      // Words only is not a photo: set aside like a broken one, so it takes no place.
      const tile = copy && !(row.source === "momen" && await isTextCard(copy.tile)) ? copy.tile : null;
      return { source: row.source, source_id: row.source_id, owner_id: row.owner_id, tile, lum: copy?.lum ?? 128 };
    })));
  }
  // Nothing could be read at all: the storage is out of reach, not the photos broken. Try again later.
  if (!rows.length || !read) return 0;
  const added = await db().rpc("mw_mosaic_add", { p_goal: MOSAIC_GOAL, p_items: ready });
  if (added.error) throw added.error;
  itemsMark.clear();
  return Number(added.data ?? 0);
}

/** Takes the waiting photos in after this answer, one batch per server at a time. */
export function scheduleIntake(minAgeSeconds: number): void {
  if (working || !isR2Configured()) return;
  working = true;
  const run = async () => {
    try { await takeIn(minAgeSeconds); } catch (error) { console.warn("main-wam: foto Mozaik belum masuk", error instanceof Error ? error.message : error); } finally { working = false; }
  };
  try { after(run); } catch { working = false; }
}

/* ── Sheets ───────────────────────────────────────────────────────────────────────────────────── */

const built = new Map<string, Promise<Buffer>>();

/** One sheet as a JPEG (its photos, the rest blank), or null when no photo has a number on it. `mark` names its contents (the cache). */
export async function mosaicSheet(sheet: number, mark: string): Promise<Buffer | null> {
  const cacheKey = `${sheet}:${mark}`;
  const ready = built.get(cacheKey);
  if (ready) return ready;
  const { data, error } = await db().from("mw_mosaic_items").select("seq,tile").gte("seq", sheet * SHEET_TILES).lt("seq", (sheet + 1) * SHEET_TILES).order("seq");
  if (error) { if (mwMissing(error as DbError)) return null; databaseError({ message: error.message ?? "", code: error.code }); }
  const rows = (data ?? []) as { seq: number; tile: string }[];
  if (!rows.length) return null;
  const work = (async () => {
    const sharp = (await import("sharp")).default;
    const side = SHEET_SIDE * SHEET_TILE_PX;
    return sharp({ create: { width: side, height: side, channels: 3, background: "#EFE6DA" } })
      .composite(rows.map(row => { const { x, y } = sheetSpot(row.seq); return { input: Buffer.from(row.tile, "base64"), left: x, top: y }; }))
      .jpeg({ quality: 74 }).toBuffer();
  })();
  built.set(cacheKey, work);
  work.catch(() => built.delete(cacheKey));
  // The newest few dozen: every sheet, with room for the ones still filling.
  while (built.size > 40) built.delete(built.keys().next().value!);
  return work;
}

/** What each sheet holds, as a short text that changes with its photos (part of its address, so a phone keeps the unchanged ones). */
export function sheetMarks(rows: readonly { seq: number; id: string }[], digest: (text: string) => string): Map<number, string> {
  const held = new Map<number, string[]>();
  for (const row of rows) { const sheet = sheetOf(row.seq); held.set(sheet, [...(held.get(sheet) ?? []), `${row.seq}:${row.id}`]); }
  return new Map([...held].map(([sheet, parts]) => [sheet, digest(parts.join(","))]));
}

/* ── One photo that is not a Momen photo (the viewer) ─────────────────────────────────────────── */

type Joined = Record<string, unknown> | null;
const FROM: Record<string, { table: string; columns: string; title: (row: Record<string, unknown>) => string | null }> = {
  bingo: { table: "mw_bingo_submissions", columns: "file_key,created_at,cell:mw_bingo_cells(title)", title: row => ((row.cell as Joined)?.title as string) ?? null },
  wahana: { table: "mw_wahana_submissions", columns: "file_key,created_at,ride:mw_wahana_rides(name)", title: row => ((row.ride as Joined)?.name as string) ?? null },
  bebas: { table: "mw_free_photos", columns: "file_key,created_at,ride_name", title: row => (row.ride_name as string) ?? null },
  fotografer: { table: "mw_photographer_photos", columns: "file_key:big_key,medium_key,thumb_key,created_at:taken_at,album:mw_photographer_albums(title),by:mw_photographers(name)", title: row => ((row.album as Joined)?.title as string) ?? null },
};
const notFound = () => new ServiceError(404, "Foto tidak ditemukan.");

/** The photo behind an item, only while it may still be in the Mozaik (hidden or turned down since: 404). */
async function original(id: string) {
  const { data, error } = await db().from("mw_mosaic_items").select("id,source,source_id,owner_id").eq("id", id).not("seq", "is", null).maybeSingle();
  if (error || !data) throw notFound();
  const item = data as Pick<MosaicItemRow, "id" | "source" | "source_id" | "owner_id">;
  const from = FROM[item.source];
  if (!from) throw notFound();
  const [allowed, row] = await Promise.all([
    db().from("mw_mosaic_sources").select("source_id").eq("source", item.source).eq("source_id", item.source_id).maybeSingle(),
    db().from(from.table).select(from.columns).eq("id", item.source_id).maybeSingle(),
  ]);
  if (allowed.error || !allowed.data || row.error || !row.data) throw notFound();
  const found = row.data as unknown as Record<string, unknown>;
  return { item, found, key: String(found.file_key), takenAt: String(found.created_at), title: from.title(found), by: ((found.by as Joined)?.name as string) ?? null };
}

export async function mosaicPhotoDetail(viewer: MainWamViewer, id: string): Promise<PhotoDetail> {
  const { item, takenAt, title, by } = await original(id);
  const name = item.owner_id ? (await mainWamPeople()).get(item.owner_id)?.name : by;
  return { id: item.id, owner: { name: name ?? "Rekan" }, mine: !!item.owner_id && item.owner_id === viewer.id, sessionTitle: title, takenAt };
}

export async function mosaicPhotoAddress(id: string, options: { download?: boolean } = {}): Promise<{ address: string; cacheSeconds: number }> {
  const { key, takenAt } = await original(id);
  const address = await viewAddress(key, "besar", Date.now(), options.download ? photoFileName(takenAt, { fallback: id }) : undefined);
  if (!address) throw notFound();
  return { address, cacheSeconds: redirectSeconds("besar") };
}

/** The sizes the zoomed-in canvas shows: `kecil` for some dozens of photos on the screen, `sedang` when one nearly fills it. */
export type MosaicViewSize = "kecil" | "sedang";
/** The long side of a game photo's small view, as Momen keeps its own (480 px). */
const SMALL_VIEW_PX = 480;

/**
 * A photo for the zoomed-in canvas. A photographer's has its own smaller files. A game's has only the large one (at most some
 * 500 KB): `sedang` is that file, `kecil` is made from it here, so that a screen of forty stays light on mobile data.
 */
export async function mosaicPhotoView(id: string, size: MosaicViewSize): Promise<{ address: string; cacheSeconds: number } | { bytes: Buffer; cacheSeconds: number }> {
  const { item, found, key } = await original(id);
  const own = item.source === "fotografer" ? String(size === "kecil" ? found.thumb_key : found.medium_key) : size === "sedang" ? key : null;
  const policy = size === "kecil" ? "kecil" : "besar";
  const cacheSeconds = redirectSeconds(policy);
  if (own) {
    const address = await viewAddress(own, policy);
    if (!address) throw notFound();
    return { address, cacheSeconds };
  }
  const file = await readObject(key).catch(() => null);
  if (!file) throw notFound();
  const sharp = (await import("sharp")).default;
  const bytes = await sharp(Buffer.from(file.bytes)).rotate().resize(SMALL_VIEW_PX, SMALL_VIEW_PX, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 78 }).toBuffer().catch(() => { throw notFound(); });
  return { bytes, cacheSeconds };
}
