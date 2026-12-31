import "server-only";
import { TEMPAT_MIGRATION, venueRowSchema, type Venue, type VenueRow } from "@/lib/main-wam/tempat";
import { isR2Configured, presignDownload } from "../r2";
import { sharedRead } from "../shared-read";
import { createPrivilegedClient } from "../supabase/admin";
import { mwFail, mwMissing } from "./errors";

/*
 * Cerita tempat on the server: the published venues with their photos' addresses. It only adds to a screen that works
 * without it, so nothing here may break one: before the migration, with a row that cannot be read, or without an answer
 * from the database, the venue is left out. Shapes and rules: src/lib/main-wam/tempat.ts.
 */

const COLUMNS = "id,name,address,map_place_id,aliases,about,reason,facts,photos";

async function readRows(): Promise<VenueRow[]> {
  const { data, error } = await createPrivilegedClient().from("mw_venues").select(COLUMNS).eq("published", true).order("sort", { ascending: true }).limit(100);
  if (error) { if (mwMissing(error)) return []; mwFail(error, TEMPAT_MIGRATION); }
  return (data ?? []).flatMap(row => {
    const read = venueRowSchema.safeParse(row);
    if (read.success) return [read.data];
    console.error("main-wam tempat: baris tidak terbaca", (row as { id?: unknown }).id, read.error.issues[0]);
    return [];
  });
}

const shownRows = sharedRead(readRows);

const HOUR = 3600;
/** One address per photo for six hours, so a phone keeps the photo it already has; the address itself lives twice as long. */
const signed = new Map<string, { url: string; until: number }>();

async function photoUrl(key: string): Promise<string | null> {
  if (key.startsWith("/")) return key;
  if (!isR2Configured()) return null;
  const now = Date.now(), kept = signed.get(key);
  if (kept && kept.until > now) return kept.url;
  const url = await presignDownload(key, { seconds: 12 * HOUR });
  signed.set(key, { url, until: now + 6 * HOUR * 1000 });
  return url;
}

export async function loadVenues(): Promise<Venue[]> {
  try {
    return await Promise.all((await shownRows()).map(async row => ({
      id: row.id, name: row.name, address: row.address, mapPlaceId: row.map_place_id, aliases: row.aliases, about: row.about, reason: row.reason, facts: row.facts,
      photos: (await Promise.all(row.photos.map(async ({ key, ...photo }) => {
        const src = await photoUrl(key).catch(() => null);
        return src ? [{ src, ...photo }] : [];
      }))).flat(),
    })));
  } catch (error) {
    console.warn("main-wam tempat: cerita tempat tidak dimuat", error instanceof Error ? error.message : error);
    return [];
  }
}
