import "server-only";
import { randomUUID } from "node:crypto";
import { guestPhotoAddress, guestPhotoKey } from "@/lib/hosting/photo-store";
import { sniffPhoto } from "@/lib/image-signature";
import { ServiceError } from "../config";
import { putObject, readObject, removeObjects } from "../r2";

/*
 * The photos of a visit's lobby TV, kept on the server (9 Dec 2026). Whatever the person chose is made ready here again, whatever
 * the browser did before: turned upright by its own orientation, no more than 2000 px on the long side, one WebP, with none of the
 * camera's own data (place, time). The browser had already shrunk it to a size that fits one request; this is the guard, and the
 * same result for a photo that did not come from the browser's own fitting.
 */

/** One request carries a photo up to this size (the platform allows 4.5 MB for a whole request). */
export const VISIT_PHOTO_MAX_BYTES = 4 * 1024 * 1024;
export const VISIT_PHOTO_LONG_SIDE = 2000;
/** Below this the TV shows the photo soft: it is stored all the same, and the person is told. */
export const VISIT_PHOTO_SOFT_BELOW = 1100;

export type StoredPhoto = { src: string; width: number; height: number; soft: boolean };

/** The photo as it is stored: upright, at most VISIT_PHOTO_LONG_SIDE, WebP. */
export async function fitVisitPhoto(bytes: Uint8Array): Promise<{ bytes: Uint8Array; width: number; height: number; soft: boolean }> {
  if (!bytes.byteLength) throw new ServiceError(422, "Berkasnya kosong. Pilih foto lain.");
  if (bytes.byteLength > VISIT_PHOTO_MAX_BYTES) throw new ServiceError(413, "Ukuran foto paling besar 4 MB.");
  const kind = sniffPhoto(bytes);
  if (kind !== "jpeg" && kind !== "png" && kind !== "webp") throw new ServiceError(415, "Format foto tidak dikenali. Pakai JPG, PNG, atau WebP.");
  let sharp: typeof import("sharp").default;
  try { sharp = (await import("sharp")).default; } catch { throw new ServiceError(503, "Pengolah foto belum tersedia di server ini."); }
  try {
    const { data, info } = await sharp(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength), { failOn: "error" })
      .autoOrient()
      .resize({ width: VISIT_PHOTO_LONG_SIDE, height: VISIT_PHOTO_LONG_SIDE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    return { bytes: new Uint8Array(data), width: info.width, height: info.height, soft: Math.max(info.width, info.height) < VISIT_PHOTO_SOFT_BELOW };
  } catch {
    throw new ServiceError(422, "Foto ini tidak bisa dibaca. Coba foto lain.");
  }
}

/** Makes the photo ready and keeps it under the visit; the answer is the address the TV loads it from. */
export async function storeVisitPhoto(visitId: string, bytes: Uint8Array): Promise<StoredPhoto> {
  const made = await fitVisitPhoto(bytes);
  const name = `${randomUUID()}.webp`;
  const key = guestPhotoKey(visitId, name);
  if (!key) throw new ServiceError(404, "Kunjungan tidak dikenal.");
  await putObject(key, made.bytes, "image/webp");
  return { src: guestPhotoAddress(visitId, name), width: made.width, height: made.height, soft: made.soft };
}

/** A stored photo for the TV, or null when there is none by that name. */
export async function visitPhotoImage(visitId: string, name: string): Promise<{ bytes: Uint8Array; type: string } | null> {
  const key = guestPhotoKey(visitId, name);
  if (!key) return null;
  try { return await readObject(key); } catch { return null; }
}

/** Removes photos nothing points at any more. Never fails the change that made them unused: a left-over file only costs space. */
export async function forgetPhotos(keys: string[]): Promise<void> {
  if (!keys.length) return;
  try { await removeObjects(keys); } catch { /* left for later */ }
}
