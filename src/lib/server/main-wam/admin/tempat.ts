import "server-only";
import { randomUUID } from "node:crypto";
import { aliasesAfter, isUploadedVenuePhoto, newVenueId, venueContent, venuePhotoKey, venuePhotos, venueWithName, type AdminVenue, type VenueBoard, type VenueContent, type VenueInput } from "@/lib/main-wam/admin/tempat";
import { HOTEL_ID } from "@/lib/main-wam/peta/session-place";
import { venueRowSchema } from "@/lib/main-wam/tempat";
import { sniffPhoto } from "@/lib/image-signature";
import { isSupabaseConfigured, ServiceError } from "../../config";
import { isR2Configured, putObject } from "../../r2";
import { mwMissing } from "../errors";
import { clearVenues, VENUE_COLUMNS, venuePhotoUrl } from "../tempat";
import { adminFail, adminWaiting, db } from "./common";

/*
 * Admin WAM 2026 → Tempat dan hotel: reads every venue, hidden ones and photos that are held back too, and saves one at a
 * time. Shapes and limits: src/lib/main-wam/admin/tempat.ts; the participants' side: ../tempat.ts.
 */

const COLUMNS = `${VENUE_COLUMNS},published,updated_at`;

function venueOf(row: Record<string, unknown>): AdminVenue | null {
  const read = venueRowSchema.safeParse(row);
  if (!read.success) { console.error("main-wam admin tempat: baris tidak terbaca", row.id, read.error.issues[0]); return null; }
  return { id: read.data.id, version: String(row.updated_at), hotel: read.data.map_place_id === HOTEL_ID, ...venueContent(read.data, row.published === true) };
}

export async function adminVenues(): Promise<VenueBoard> {
  const none: VenueBoard = { venues: [], migrated: false, storage: isR2Configured(), links: {}, broken: [] };
  if (!isSupabaseConfigured()) return none;
  const { data, error } = await db().from("mw_venues").select(COLUMNS).order("sort", { ascending: true }).limit(100);
  if (error) { if (mwMissing(error)) return none; adminFail(error); }
  const rows = (data ?? []) as unknown as Record<string, unknown>[];
  const venues = rows.map(venueOf);
  const keys = [...new Set(venues.flatMap(venue => venue ? venuePhotos(venue).map(photo => photo.key) : []))];
  const links = await Promise.all(keys.map(async key => [key, await venuePhotoUrl(key).catch(() => null)] as const));
  return {
    venues: venues.filter(venue => venue !== null), migrated: true, storage: isR2Configured(),
    links: Object.fromEntries(links.filter((entry): entry is [string, string] => !!entry[1])),
    broken: rows.filter((_, index) => !venues[index]).map(row => String(row.id)),
  };
}

const CHANGED = "Tempat ini baru saja diubah orang lain, jadi perubahanmu belum disimpan. Salin teksmu, muat ulang halaman, lalu ubah lagi.";

export async function saveVenue(id: string, { version, venue }: VenueInput): Promise<VenueBoard> {
  const { data, error } = await db().from("mw_venues").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) adminFail(error);
  if (!data) throw new ServiceError(404, "Tempat tidak ditemukan. Muat ulang halaman.");
  const before = venueOf(data as unknown as Record<string, unknown>);
  if (!before) throw new ServiceError(409, "Isi tempat ini rusak dan tidak bisa diubah dari sini. Hubungi tim CoE.");
  if (before.version !== version) throw new ServiceError(409, CHANGED);
  const known = new Set(venuePhotos(before).map(photo => photo.key));
  if (venuePhotos(venue).some(photo => !known.has(photo.key) && !isUploadedVenuePhoto(photo.key))) throw new ServiceError(422, "Ada foto yang tidak dikenali. Unggah ulang fotonya.");
  if (venue.sections.length && !before.hotel) throw new ServiceError(422, "Hanya hotel yang punya bagian Info hotel.");
  const { name, address, about, reason, facts, photos, sections, published } = venue;
  const { data: saved, error: failed } = await db().from("mw_venues")
    .update({ name, address, about, reason, facts, photos, sections, published, aliases: aliasesAfter(before, venue), updated_at: new Date().toISOString() })
    .eq("id", id).eq("updated_at", version).select("id");
  if (failed) adminFail(failed);
  if (!saved?.length) throw new ServiceError(409, CHANGED);
  clearVenues();
  const board = await adminVenues();
  if (!board.migrated) throw adminWaiting();
  return board;
}

/** Adds a venue at the end of the list. Its name must be new: a session's place finds only one venue by it. */
export async function addVenue(venue: VenueContent): Promise<VenueBoard> {
  const { data, error } = await db().from("mw_venues").select("id,name,aliases,sort").limit(100);
  if (error) adminFail(error);
  const rows = (data ?? []) as { id: string; name: string; aliases: string[]; sort: number }[];
  if (rows.length >= 100) throw new ServiceError(409, "Sudah ada 100 tempat. Ubah tempat yang tidak dipakai.");
  const same = venueWithName([venue.name, ...venue.aliases], rows);
  if (same) throw new ServiceError(409, `Nama ini sudah dipakai ${same.name}. Ubah tempat itu, atau pakai nama lain.`);
  if (venuePhotos(venue).some(photo => !isUploadedVenuePhoto(photo.key))) throw new ServiceError(422, "Ada foto yang tidak dikenali. Unggah ulang fotonya.");
  if (venue.sections.length) throw new ServiceError(422, "Hanya hotel yang punya bagian Info hotel.");
  const { name, address, about, reason, facts, photos, published } = venue;
  const { error: failed } = await db().from("mw_venues").insert({
    id: newVenueId(name, rows.map(row => row.id)), name, address, about, reason, facts, photos, published, sections: [],
    aliases: aliasesAfter(venue, venue), sort: Math.max(0, ...rows.map(row => row.sort)) + 10,
  });
  if (failed?.code === "23505") throw new ServiceError(409, "Tempat ini baru saja ditambahkan. Muat ulang halaman.");
  if (failed) adminFail(failed);
  clearVenues();
  return adminVenues();
}

/** Wide enough to read a floor plan when it is enlarged. */
const SIDE = 2000;

/** Stores a photo upright, without the camera's data (where it was taken), and answers its key; it shows once the venue with it is saved. */
export async function addVenuePhoto(bytes: Uint8Array): Promise<{ key: string; src: string; width: number; height: number }> {
  if (!isR2Configured()) throw new ServiceError(503, "Foto belum bisa diunggah karena penyimpanan berkas belum disiapkan. Hubungi tim CoE.");
  const kind = sniffPhoto(bytes);
  if (!kind || kind === "heic") throw new ServiceError(415, "Format foto tidak dikenali. Pakai JPG, PNG, atau WebP.");
  const sharp = await import("sharp").then(module => module.default).catch(() => { throw new ServiceError(503, "Pengolah gambar belum tersedia di server ini. Coba lagi nanti."); });
  const { data, info } = await sharp(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), { failOn: "error", limitInputPixels: 60_000_000 })
    .autoOrient().resize({ width: SIDE, height: SIDE, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 82, mozjpeg: true })
    .toBuffer({ resolveWithObject: true }).catch(() => { throw new ServiceError(422, "Foto tidak bisa dibaca. Pakai berkas JPG, PNG, atau WebP yang lain."); });
  const key = venuePhotoKey(randomUUID());
  await putObject(key, new Uint8Array(data), "image/jpeg").catch(problem => {
    console.error("main-wam admin tempat: foto tidak tersimpan", problem instanceof Error ? problem.message : problem);
    throw new ServiceError(503, "Foto belum bisa disimpan. Coba lagi sebentar.");
  });
  return { key, src: (await venuePhotoUrl(key))!, width: info.width, height: info.height };
}
