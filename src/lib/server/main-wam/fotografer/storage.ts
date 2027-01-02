import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isJpeg } from "@/lib/pra-wam/minutes-photos";
import { praWamSecret } from "@/lib/pra-wam/session-token";
import type { PhotoVariant } from "@/lib/main-wam/fotografer/types";
import { ServiceError } from "../../config";
import { copyObject, isR2Configured, presignUpload, removeObjects, uploadedStart } from "../../r2";
import { viewAddress } from "../momen/storage";

/*
 * Where the photographers' files live (R2, private), the same way Momen keeps its own (momen/storage.ts):
 *   - a photo's id comes from its photographer and the browser's file id (HMAC with the server's secret), so a repeat lands
 *     on the same files and the same row, and nobody can aim at another's files;
 *   - three files per photo under main-wam/fotografer/<photographer>/<id>[-sedang|-kecil].jpg: 2560 px, 1080 px, 560 px
 *     (the original is not stored);
 *   - the browser first puts them under tmp/main-wam/fotografer/ (a presigned PUT, type and exact size signed), the server
 *     checks their first bytes and copies them inside storage; what is never kept is emptied by the bucket's lifecycle rule on tmp/;
 *   - views are presigned GETs handed out unchanged for a while (VIEW_POLICY): the 2560 copy closes within 15 minutes,
 *     the small ones within two hours.
 */

export type FotograferKeys = Record<PhotoVariant, string>;
const SUFFIX: Record<PhotoVariant, string> = { besar: ".jpg", sedang: "-sedang.jpg", kecil: "-kecil.jpg" };
const filesUnder = (prefix: string, id: string): FotograferKeys => ({ besar: `${prefix}${id}${SUFFIX.besar}`, sedang: `${prefix}${id}${SUFFIX.sedang}`, kecil: `${prefix}${id}${SUFFIX.kecil}` });

export const KEPT_PREFIX = "main-wam/fotografer/";
export const UPLOAD_PREFIX = "tmp/main-wam/fotografer/";
export const keysOf = (photographerId: string, id: string): FotograferKeys => filesUnder(`${KEPT_PREFIX}${photographerId}/`, id);
export const uploadKeysOf = (id: string): FotograferKeys => filesUnder(UPLOAD_PREFIX, id);

export const storageReady = () => isR2Configured();
const notReady = () => new ServiceError(503, "Penyimpanan foto belum disiapkan. Hubungi admin WAM.");

function secret(): string {
  const value = praWamSecret();
  if (!value) throw new ServiceError(503, "Login WAM belum disiapkan.");
  return value;
}

/** The photo's id for one photographer's file: a v4-shaped uuid from an HMAC (stable, unguessable). */
export function photoIdFor(photographerId: string, clientId: string, key = secret()): string {
  const bytes = createHmac("sha256", key).update(`mw-fotografer\0${photographerId}\0${clientId.toLowerCase()}`).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** What the first step agreed with the browser: the photo's id and the three sizes (and the picture's size), until when. */
export type Agreed = { id: string; size: number; midSize: number; thumbSize: number; width: number; height: number };
const TOKEN_SECONDS = 15 * 60;
const signature = (agreed: Agreed, expires: number, key: string) =>
  createHmac("sha256", key).update(`mw-fotografer-unggah\0${agreed.id}\0${agreed.size}\0${agreed.midSize}\0${agreed.thumbSize}\0${agreed.width}\0${agreed.height}\0${expires}`).digest("hex");

export function uploadToken(agreed: Agreed, now = Date.now(), key = secret()): string {
  const expires = Math.floor(now / 1000) + TOKEN_SECONDS;
  return `${expires}.${signature(agreed, expires, key)}`;
}

export function tokenMatches(token: string, agreed: Agreed, now = Date.now(), key = secret()): boolean {
  const [expiresText, given] = token.split(".");
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires * 1000 < now || !/^[0-9a-f]{64}$/.test(given ?? "")) return false;
  return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(signature(agreed, expires, key), "hex"));
}

/** Three upload addresses under tmp/ (10 minutes each), type and exact size signed. */
export async function uploadAddresses(id: string, sizes: { size: number; midSize: number; thumbSize: number }): Promise<FotograferKeys> {
  if (!storageReady()) throw notReady();
  const keys = uploadKeysOf(id);
  const [besar, sedang, kecil] = await Promise.all([
    presignUpload(keys.besar, "image/jpeg", sizes.size), presignUpload(keys.sedang, "image/jpeg", sizes.midSize), presignUpload(keys.kecil, "image/jpeg", sizes.thumbSize),
  ]);
  return { besar, sedang, kecil };
}

/** The three uploads are there with the agreed sizes and are JPEGs; otherwise 422 (and they are removed). */
export async function checkUploaded(id: string, sizes: { size: number; midSize: number; thumbSize: number }): Promise<void> {
  if (!storageReady()) throw notReady();
  const keys = uploadKeysOf(id);
  let starts: Uint8Array[];
  try {
    starts = await Promise.all([uploadedStart(keys.besar, sizes.size), uploadedStart(keys.sedang, sizes.midSize), uploadedStart(keys.kecil, sizes.thumbSize)]);
  } catch (error) {
    await removeUploads(id);
    throw error;
  }
  if (!starts.every(isJpeg)) { await removeUploads(id); throw new ServiceError(422, "Isi berkas bukan foto JPEG. Pilih fotonya lagi."); }
}

/** A kept file never changes under its key (the id is per photo): browsers may keep it as long as its address works. */
export const KEPT_CACHE_CONTROL = "private, max-age=31536000, immutable";

/** The three checked uploads copied, inside storage, to the photo's own keys. A failed copy answers 503 (the portal tries again). */
export async function keepUploaded(photographerId: string, id: string): Promise<FotograferKeys> {
  if (!storageReady()) throw notReady();
  const from = uploadKeysOf(id), to = keysOf(photographerId, id);
  try {
    await Promise.all((Object.keys(SUFFIX) as PhotoVariant[]).map(variant => copyObject(from[variant], to[variant], "image/jpeg", KEPT_CACHE_CONTROL)));
  } catch {
    throw new ServiceError(503, "Foto belum dapat disimpan. Coba lagi sebentar lagi.");
  }
  return to;
}

/** The uploads of one photo (after "simpan", or given up); a failure is left to the lifecycle rule. */
export async function removeUploads(id: string): Promise<void> {
  if (!storageReady()) return;
  await removeObjects(Object.values(uploadKeysOf(id))).catch(() => undefined);
}

/** A photo's kept files (a photographer deleting one of their own, or the admin deleting one) and its uploads. */
export async function removePhotoFiles(id: string, kept: (string | null | undefined)[]): Promise<void> {
  if (!storageReady()) return;
  const keys = [...kept.filter((key): key is string => !!key), ...Object.values(uploadKeysOf(id))];
  await removeObjects([...new Set(keys)]).catch(() => undefined);
}

/**
 * A short-lived address of a kept file. The 2560 copy uses the large policy (15 minutes), the 1080 and 560 copies the
 * small one (an hour, so a grid fetched again keeps its pictures). With `download` the address saves the file under a plain name.
 */
export const fileAddress = (key: string | null | undefined, variant: PhotoVariant, download?: string, now = Date.now()) =>
  viewAddress(key, variant === "besar" ? "besar" : "kecil", now, download);
