import "server-only";
import { TEMPAT_MIGRATION, venueRowSchema, type Venue, type VenueGuide, type VenuePhoto, type VenueRow } from "@/lib/main-wam/tempat";
import { HOTEL_ID } from "@/lib/main-wam/peta/session-place";
import { isR2Configured, presignDownload } from "../r2";
import { sharedRead } from "../shared-read";
import { createPrivilegedClient } from "../supabase/admin";
import { mwFail, mwMissing } from "./errors";

/*
 * Cerita tempat on the server: the published venues with their photos' addresses. It only adds to a screen that works
 * without it, so nothing here may break one: before the migration, with a row that cannot be read, or without an answer
 * from the database, the venue is left out. Shapes and rules: src/lib/main-wam/tempat.ts.
 */

export const VENUE_COLUMNS = "id,name,address,map_place_id,aliases,about,reason,facts,photos,sections";

async function readRows(): Promise<VenueRow[]> {
  const { data, error } = await createPrivilegedClient().from("mw_venues").select(VENUE_COLUMNS).eq("published", true).order("sort", { ascending: true }).limit(100);
  if (error) { if (mwMissing(error)) return []; mwFail(error, TEMPAT_MIGRATION); }
  return (data ?? []).flatMap(row => {
    const read = venueRowSchema.safeParse(row);
    if (read.success) return [read.data];
    console.error("main-wam tempat: baris tidak terbaca", (row as { id?: unknown }).id, read.error.issues[0]);
    return [];
  });
}

const shownRows = sharedRead(readRows);
/** After a change in Admin. */
export const clearVenues = () => shownRows.clear();

const HOUR = 3600;
/** One address per photo for six hours, so a phone keeps the photo it already has; the address itself lives twice as long. */
const signed = new Map<string, { url: string; until: number }>();

export async function venuePhotoUrl(key: string): Promise<string | null> {
  if (key.startsWith("/")) return key;
  if (!isR2Configured()) return null;
  const now = Date.now(), kept = signed.get(key);
  if (kept && kept.until > now) return kept.url;
  const url = await presignDownload(key, { seconds: 12 * HOUR });
  signed.set(key, { url, until: now + 6 * HOUR * 1000 });
  return url;
}

/** A photo whose time (`from`) has not come, or whose address cannot be made, is left out. */
const shownPhotos = async (photos: VenueRow["photos"]): Promise<VenuePhoto[]> => (await Promise.all(photos.map(async ({ key, from, ...photo }) => {
  if (from && Date.parse(from) > Date.now()) return [];
  const src = await venuePhotoUrl(key).catch(() => null);
  return src ? [{ src, ...photo }] : [];
}))).flat();

const venueOf = async (row: VenueRow): Promise<Venue> => ({
  id: row.id, name: row.name, address: row.address, mapPlaceId: row.map_place_id, aliases: row.aliases, about: row.about, reason: row.reason, facts: row.facts,
  photos: await shownPhotos(row.photos), guide: row.map_place_id === HOTEL_ID && row.sections.length > 0,
});

async function orNone<T>(read: () => Promise<T>, none: T): Promise<T> {
  try { return await read(); } catch (error) {
    console.warn("main-wam tempat: cerita tempat tidak dimuat", error instanceof Error ? error.message : error);
    return none;
  }
}

export const loadVenues = (): Promise<Venue[]> => orNone(async () => Promise.all((await shownRows()).map(venueOf)), []);

const hotelRow = async () => (await shownRows()).find(row => row.map_place_id === HOTEL_ID && row.sections.length > 0) ?? null;

/** The hotel's name when its page can be opened (for Saya's row); null while it is hidden or has no sections. */
export const hotelGuideName = (): Promise<string | null> => orNone(async () => (await hotelRow())?.name ?? null, null);

/** The hotel with its sections, for its own page. */
export const loadHotelGuide = (): Promise<VenueGuide | null> => orNone(async () => {
  const row = await hotelRow();
  if (!row) return null;
  return { ...await venueOf(row), sections: await Promise.all(row.sections.map(async section => ({ ...section, photos: await shownPhotos(section.photos) }))) };
}, null);
