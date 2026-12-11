import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { kindFromMime, photoExtension, photoMime, type PhotoKind } from "@/lib/image-signature";
import { versionKeys, versionKindOf, versionMime } from "@/lib/gallery";
import { upAlbumPath, upApi } from "@/lib/routes";
import {
  albumProblem, isAlbumSlug, itemFileName, itemFolder, nameShows, signOf, slugProblem, UP_ALBUMS_MIGRATION, WALL_MOST, wallPhase, wordsProblem,
  type Album, type AlbumInput, type AlbumMode, type AlbumNames, type AlbumPatch, type AlbumUpload, type MyWish, type PublicAlbum, type WallFeed, type WishInput,
  answered, type Feedback, type WallShow,
} from "@/lib/up/album";
import { rateLimitSecret, ServiceError } from "../config";
import { databaseError } from "../http";
import { isR2Configured, presignDownload, presignUpload, removeObjects, uploadedStart, verifyUpload } from "../r2";
import { sniffVideo, tvVideoTypes, type TvVideoStart } from "@/lib/pra-wam/tv";
import { createPrivilegedClient } from "../supabase/admin";

/*
 * Unggah foto (/up), 10 Dec 2026, see lib/up/album.ts. The album's address opens it (with its PIN when it has one); the
 * admin (/admin/up) sets everything and hides an item at once. Photos go straight to R2 in three sizes made on the phone.
 */

const db = () => createPrivilegedClient();
const CLASH = "23505";
const ALBUM_COLUMNS = "id,slug,title,tagline,mode,active,pin_hash,to_tv,sign_title,sign_line,names,max_items,closes_at,created_at";
const ITEM_COLUMNS = "id,album_id,status,hidden,name,show_name,message,original_key,original_kind,original_bytes,large_key,large_bytes,thumb_key,thumb_bytes,width,height,on_tv,created_at";
type AlbumRow = {
  id: string; slug: string; title: string; tagline: string; mode: AlbumMode; active: boolean; pin_hash: string | null; to_tv: boolean;
  sign_title: string; sign_line: string; names: AlbumNames; max_items: number; closes_at: string | null; created_at: string;
};
type ItemRow = {
  id: string; album_id: string; status: "uploading" | "ready"; hidden: boolean; name: string; show_name: boolean; message: string;
  original_key: string | null; original_kind: string | null; original_bytes: number | null; large_key: string | null; large_bytes: number | null;
  thumb_key: string | null; thumb_bytes: number | null; width: number | null; height: number | null; on_tv: boolean; created_at: string;
};

const notMigrated = (error: { code?: string; message?: string }) => ["42P01", "PGRST205"].includes(error.code ?? "") || /up_(albums|items)/.test(error.message ?? "");
const waiting = () => new ServiceError(503, `Unggah foto menunggu migrasi ${UP_ALBUMS_MIGRATION}.`);
const gone = () => new ServiceError(404, "Album tidak ditemukan.");
function fail(error: { code?: string; message?: string }): never {
  if (notMigrated(error)) throw waiting();
  databaseError({ message: error.message ?? "", code: error.code });
}

const asPublic = (row: AlbumRow): PublicAlbum => ({ slug: row.slug, title: row.title, tagline: row.tagline, mode: row.mode, names: row.names, hasPin: !!row.pin_hash });
const asAlbum = (row: AlbumRow, used: number): Album => ({
  id: row.id, slug: row.slug, title: row.title, tagline: row.tagline, mode: row.mode, active: row.active, hasPin: !!row.pin_hash, toTv: row.to_tv,
  signTitle: row.sign_title, signLine: row.sign_line, names: row.names, maxItems: row.max_items, closesAt: row.closes_at, createdAt: row.created_at, used,
});
/* ---------- the wall's plan (10 Dec 2026, migration up/202612100005): wishes from a time, field photos before ---------- */

export const UP_WALL_MIGRATION = "up/202612100005_up_album_wall.sql";
export const UP_WORDS_MIGRATION = "up/202612100006_up_album_wish_words.sql";
type WallPlan = { wishesAt: string | null; wallAlbumId: string | null; wishWords: number | null };
type PlanRow = { id: string; wishes_at?: string | null; wall_album_id?: string | null; wish_words?: number | null };
/**
 * The wall plans and word limits of some albums. Each comes with its own migration: a column not there yet reads as none (the
 * wall then shows its wishes at once; a wish takes 140 characters), so the albums still work while a migration waits.
 */
async function wallPlans(ids: string[]): Promise<Map<string, WallPlan>> {
  if (!ids.length) return new Map();
  let rows: PlanRow[] | null = null;
  for (const columns of ["id,wishes_at,wall_album_id,wish_words", "id,wishes_at,wall_album_id", "id,wish_words"]) {
    const { data, error } = await db().from("up_albums").select(columns).in("id", ids);
    if (!error && data) { rows = data as unknown as PlanRow[]; break; }
  }
  return new Map((rows ?? []).map(row => [row.id, { wishesAt: row.wishes_at ?? null, wallAlbumId: row.wall_album_id ?? null, wishWords: row.wish_words ?? null }]));
}
const withPlan = (album: Album, plan: WallPlan | undefined): Album => ({ ...album, wishesAt: plan?.wishesAt ?? null, wallAlbumId: plan?.wallAlbumId ?? null, wishWords: plan?.wishWords ?? null });
export const UP_WALL_SHOW_MIGRATION = "up/202612110002_up_album_wall_show.sql";
/** What each album's wall plays (11 Dec 2026); "auto" for all before its migration. */
async function wallShows(ids: string[]): Promise<Map<string, WallShow>> {
  if (!ids.length) return new Map();
  const { data, error } = await db().from("up_albums").select("id,wall_show").in("id", ids);
  if (error) { if (noColumn(error, "wall_show")) return new Map(); fail(error); }
  return new Map(((data ?? []) as { id: string; wall_show: WallShow }[]).map(row => [row.id, row.wall_show]));
}
/* ---------- the wall's video (11 Dec 2026) ---------- */

export const UP_WALL_VIDEO_MIGRATION = "up/202612110003_up_album_wall_video.sql";
/** Each album's wall video in storage, by album; empty before its migration. */
async function wallVideos(ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const { data, error } = await db().from("up_albums").select("id,wall_video_key").in("id", ids).not("wall_video_key", "is", null);
  if (error) { if (noColumn(error, "wall_video_key")) return new Map(); fail(error); }
  return new Map(((data ?? []) as { id: string; wall_video_key: string }[]).map(row => [row.id, row.wall_video_key]));
}
const videoSign = (albumId: string, key: string, input: TvVideoStart, expires: number) =>
  createHmac("sha256", rateLimitSecret()).update(`up-video\0${albumId}\0${key}\0${input.size}\0${input.mime}\0${expires}`).digest("hex");
/** Step one: where the admin's browser sends the file (straight to storage), and a token to finish with. */
export async function startWallVideo(albumId: string, input: TvVideoStart): Promise<{ key: string; uploadUrl: string; token: string }> {
  if (!isR2Configured()) throw new ServiceError(503, "Penyimpanan belum disiapkan.");
  const row = await albumById(albumId);
  if (row.mode !== "wish") throw new ServiceError(422, "Video hanya untuk album harapan.");
  const key = `${itemFolder(albumId, "wall")}/video-${crypto.randomUUID()}.${tvVideoTypes[input.mime]}`;
  const expires = Math.floor(Date.now() / 1000) + 2 * 3600;
  return { key, uploadUrl: await presignUpload(key, input.mime, input.size), token: `${expires}.${videoSign(albumId, key, input, expires)}` };
}
/** Step two: the file is there, the agreed size, a real MP4 or WebM; it becomes the wall's video (the old one is removed). */
export async function confirmWallVideo(albumId: string, input: TvVideoStart & { key: string; token: string }): Promise<Album> {
  if (!isR2Configured()) throw new ServiceError(503, "Penyimpanan belum disiapkan.");
  const [expiresText, given] = input.token.split(".");
  const expires = Number(expiresText);
  const expected = Number.isInteger(expires) && expires * 1000 > Date.now() && /^[0-9a-f]{64}$/.test(given ?? "") ? videoSign(albumId, input.key, input, expires) : "";
  if (!expected || !timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(expected, "hex"))) throw new ServiceError(403, "Unggahan tidak dikenali. Ulangi dari awal.");
  const discard = () => removeObjects([input.key]).catch(() => undefined);
  try {
    if (!sniffVideo(await uploadedStart(input.key, input.size))) throw new ServiceError(422, "Berkas bukan video MP4 atau WebM.");
    const old = (await wallVideos([albumId])).get(albumId);
    const { error } = await db().from("up_albums").update({ wall_video_key: input.key, wall_video_mime: input.mime, updated_at: new Date().toISOString() }).eq("id", albumId);
    if (error) {
      if (["42703", "PGRST204"].includes(error.code ?? "")) throw new ServiceError(503, `Video menunggu migrasi ${UP_WALL_VIDEO_MIGRATION}.`);
      fail(error);
    }
    if (old && old !== input.key) await removeObjects([old]).catch(() => undefined);
  } catch (error) { await discard(); throw error; }
  return albumWithExtras(albumId);
}
/** Takes the wall's video away (the file too); a wall set to "video" goes back to "auto". */
export async function removeWallVideo(albumId: string): Promise<Album> {
  const old = (await wallVideos([albumId])).get(albumId);
  const { error } = await db().from("up_albums").update({ wall_video_key: null, wall_video_mime: null, updated_at: new Date().toISOString() }).eq("id", albumId);
  if (error) fail(error);
  await db().from("up_albums").update({ wall_show: "auto" }).eq("id", albumId).eq("wall_show", "video");
  if (old) await removeObjects([old]).catch(() => undefined);
  return albumWithExtras(albumId);
}
/** A short-lived address of an album's wall video in storage, or null. Open like the wall itself. */
export async function wallVideoUrl(slug: string): Promise<string | null> {
  if (!isR2Configured()) return null;
  const row = await albumRow(slug);
  if (!row) return null;
  const key = (await wallVideos([row.id])).get(row.id);
  return key ? presignDownload(key, { seconds: 6 * 3600 }) : null;
}
async function albumWithExtras(id: string): Promise<Album> {
  const row = await albumById(id);
  const [plans, shows, videos] = await Promise.all([wallPlans([id]), wallShows([id]), wallVideos([id])]);
  return { ...withPlan(asAlbum(row, await used(id)), plans.get(id)), wallShow: shows.get(id) ?? "auto", wallVideo: videos.has(id) };
}

async function saveWallShow(id: string, show: WallShow | undefined): Promise<void> {
  if (show === undefined) return;
  const { error } = await db().from("up_albums").update({ wall_show: show }).eq("id", id);
  if (error) {
    if (["42703", "PGRST204"].includes(error.code ?? "")) throw new ServiceError(503, `Tampilan Wishing Wall menunggu migrasi ${UP_WALL_SHOW_MIGRATION}. Pengaturan lain sudah tersimpan.`);
    fail(error);
  }
}
/** Writes a wish album's word limit; before its migration a plain 503 that names it (the rest of the album is already saved). */
async function saveWishWords(id: string, wishWords: number | null | undefined): Promise<void> {
  if (wishWords === undefined) return;
  const { error } = await db().from("up_albums").update({ wish_words: wishWords }).eq("id", id);
  if (error) {
    if (["42703", "PGRST204"].includes(error.code ?? "")) throw new ServiceError(503, `Batas kata menunggu migrasi ${UP_WORDS_MIGRATION}. Pengaturan lain sudah tersimpan.`);
    fail(error);
  }
}
/** A wish with more words than its album takes: refused, the phone says so too. */
async function checkWords(row: AlbumRow, message: string | undefined) {
  if (row.mode !== "wish" || !message) return;
  const problem = wordsProblem(message, (await wallPlans([row.id])).get(row.id)?.wishWords);
  if (problem) throw new ServiceError(422, problem);
}
/** Writes a wall plan; before the migration a plain 503 that names it (the rest of the album is already saved). */
async function saveWallPlan(id: string, patch: { wishesAt?: string | null; wallAlbumId?: string | null }): Promise<void> {
  const columns = {
    ...(patch.wishesAt === undefined ? {} : { wishes_at: patch.wishesAt }),
    ...(patch.wallAlbumId === undefined ? {} : { wall_album_id: patch.wallAlbumId }),
  };
  if (!Object.keys(columns).length) return;
  if (patch.wallAlbumId) {
    if (patch.wallAlbumId === id) throw new ServiceError(422, "Pilih album foto lain, bukan album ini sendiri.");
    const { data } = await db().from("up_albums").select("mode").eq("id", patch.wallAlbumId).maybeSingle();
    if (!data) throw new ServiceError(422, "Album foto itu tidak ditemukan.");
    if ((data as { mode: AlbumMode }).mode !== "photo") throw new ServiceError(422, "Pilih album berjenis Foto saja.");
  }
  const { error } = await db().from("up_albums").update(columns).eq("id", id);
  if (error) {
    if (["42703", "PGRST204"].includes(error.code ?? "")) throw new ServiceError(503, `Jadwal Wishing Wall menunggu migrasi ${UP_WALL_MIGRATION}. Pengaturan lain sudah tersimpan.`);
    fail(error);
  }
}

const problemOf = (row: AlbumRow, used: number) => albumProblem({ active: row.active, closesAt: row.closes_at, maxItems: row.max_items }, used);

/* ---------- PIN ---------- */

const pinHash = (albumId: string, pin: string) => createHash("sha256").update(`up-pin:${albumId}:${pin}`).digest("hex");
const PIN_COOKIE = (albumId: string) => `up-${albumId.slice(0, 8)}`;
const pass = (row: AlbumRow) => createHmac("sha256", rateLimitSecret()).update(`up-pass:${row.id}:${row.pin_hash}`).digest("hex").slice(0, 32);
function same(a: string, b: string) {
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
/** Whether this browser may send to the album: always without a PIN; with one, after the PIN was given (a cookie that a new PIN undoes). */
async function unlocked(row: AlbumRow): Promise<boolean> {
  if (!row.pin_hash) return true;
  const held = (await cookies()).get(PIN_COOKIE(row.id))?.value ?? "";
  return !!held && same(held, pass(row));
}
/** Checks a PIN and, when right, lets this browser send for twelve hours. */
export async function givePin(slug: string, pin: string): Promise<void> {
  const row = await albumRow(slug);
  if (!row) throw gone();
  if (!row.pin_hash) return;
  if (!same(pinHash(row.id, pin), row.pin_hash)) throw new ServiceError(403, "PIN salah. Tanya panitia.");
  (await cookies()).set(PIN_COOKIE(row.id), pass(row), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 12 * 3600 });
}

/* ---------- one wish per phone (10 Dec 2026, migration up/202612100007) ---------- */

const DEVICE_COOKIE = "up-dev";
/**
 * This phone's private mark for an album: a keyed hash of a random cookie (made on the first send), so a wish can be told to be
 * this phone's without keeping anything about the phone. Null when the phone has no cookie yet and `make` is false.
 */
async function senderOf(albumId: string, make: boolean): Promise<string | null> {
  const jar = await cookies();
  let device = jar.get(DEVICE_COOKIE)?.value ?? "";
  if (!/^[0-9a-f]{32}$/.test(device)) {
    if (!make) return null;
    device = crypto.randomUUID().replace(/-/g, "");
    jar.set(DEVICE_COOKIE, device, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 365 * 24 * 3600 });
  }
  return createHmac("sha256", rateLimitSecret()).update(`up-sender:${albumId}:${device}`).digest("hex").slice(0, 32);
}
const noColumn = (error: { code?: string; message?: string } | null, column: string) => !!error && ["42703", "PGRST204"].includes(error.code ?? "") && (error.message ?? "").includes(column);
const noSenderColumn = (error: { code?: string; message?: string } | null) => noColumn(error, "sender");

/** This phone's wish in an album (the newest ready one), or null: none, or before the migration. */
async function ownWish(albumId: string, sender: string | null): Promise<ItemRow | null> {
  if (!sender) return null;
  const { data, error } = await db().from("up_items").select(ITEM_COLUMNS).eq("album_id", albumId).eq("sender", sender).eq("status", "ready")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) { if (noSenderColumn(error)) return null; fail(error); }
  return (data as ItemRow | null) ?? null;
}
/** Inserts an item with its sender mark; before the migration, without it. */
async function insertItem(item: Record<string, unknown>) {
  let { error } = await db().from("up_items").insert(item);
  if (noColumn(error, "feedback")) ({ error } = await db().from("up_items").insert({ ...item, feedback: undefined }));
  if (noSenderColumn(error)) ({ error } = await db().from("up_items").insert({ ...item, sender: undefined, feedback: undefined }));
  if (error) fail(error);
}

/** Whether the album asks the feedback questions; false before the migration. */
async function asksFeedback(albumId: string): Promise<boolean> {
  const { data, error } = await db().from("up_albums").select("feedback").eq("id", albumId).maybeSingle();
  if (error) { if (noColumn(error, "feedback")) return false; fail(error); }
  return !!(data as { feedback?: boolean } | null)?.feedback;
}
/** The feedback to keep with a wish: only in an album that asks, nothing when nothing was answered. */
async function feedbackColumn(row: AlbumRow, wish: WishInput | undefined): Promise<{ feedback?: Feedback }> {
  if (row.mode !== "wish" || !wish?.feedback || !answered(wish.feedback)) return {};
  return (await asksFeedback(row.id)) ? { feedback: wish.feedback } : {};
}

export async function myWish(slug: string): Promise<MyWish | null> {
  const row = await albumRow(slug);
  if (!row) throw gone();
  if (row.mode !== "wish") return null;
  const item = await ownWish(row.id, await senderOf(row.id, false));
  if (!item) return null;
  return { id: item.id, message: item.message, name: item.name, showName: item.show_name, photo: item.large_key && !item.hidden ? upApi.photo(row.slug, item.id, "large") : null };
}
/** Changes this phone's own wish (the words, the name and whether it shows); its photo stays. */
export async function changeMyWish(slug: string, wish: WishInput): Promise<MyWish> {
  const row = await openFor(slug);
  if (row.mode !== "wish") throw new ServiceError(422, "Album ini hanya menerima foto.");
  const item = await ownWish(row.id, await senderOf(row.id, false));
  if (!item) throw new ServiceError(404, "Harapanmu tidak ditemukan di HP ini.");
  if (!wish.message.trim()) throw new ServiceError(422, "Tulis harapanmu dulu.");
  await checkWords(row, wish.message);
  const { error } = await db().from("up_items").update({ message: wish.message, name: wish.name, show_name: wish.showName, updated_at: new Date().toISOString() }).eq("id", item.id);
  if (error) fail(error);
  return { id: item.id, message: wish.message, name: wish.name, showName: wish.showName, photo: item.large_key && !item.hidden ? upApi.photo(row.slug, item.id, "large") : null };
}

/* ---------- reading ---------- */

async function albumRow(slug: string): Promise<AlbumRow | null> {
  if (!isAlbumSlug(slug)) return null;
  const { data, error } = await db().from("up_albums").select(ALBUM_COLUMNS).eq("slug", slug).maybeSingle();
  if (error) { if (notMigrated(error)) return null; fail(error); }
  return data as AlbumRow | null;
}
async function used(albumId: string): Promise<number> {
  const { count, error } = await db().from("up_items").select("id", { head: true, count: "exact" }).eq("album_id", albumId);
  if (error) fail(error);
  return count ?? 0;
}

/** Whether an address after /up/ is an album (the upload page and its API serve albums, gallery links and visit links alike). */
export async function isAlbum(slug: string): Promise<boolean> {
  try { return !!(await albumRow(slug)); } catch { return false; }
}

/** What the public page needs: the album, why it takes nothing now (null: it does), and whether the PIN is still to be given. */
export async function publicAlbum(slug: string): Promise<{ album: PublicAlbum; problem: string | null; locked: boolean; remaining: number } | null> {
  const row = await albumRow(slug);
  if (!row) return null;
  const [count, plans, feedback] = await Promise.all([used(row.id), wallPlans([row.id]), row.mode === "wish" ? asksFeedback(row.id) : false]);
  return { album: { ...asPublic(row), wishWords: plans.get(row.id)?.wishWords ?? null, feedback }, problem: problemOf(row, count), locked: !(await unlocked(row)), remaining: Math.max(0, row.max_items - count) };
}

/** The album the sender may send to now, or why not. */
async function openFor(slug: string): Promise<AlbumRow> {
  const row = await albumRow(slug);
  if (!row) throw gone();
  if (!(await unlocked(row))) throw new ServiceError(403, "Masukkan PIN album dulu.");
  const problem = problemOf(row, await used(row.id));
  if (problem) throw new ServiceError(403, problem);
  return row;
}

/* ---------- sending ---------- */

const wishColumns = (row: AlbumRow, wish: WishInput | undefined) => row.mode === "wish" && wish
  ? { message: wish.message, name: wish.name, show_name: wish.showName }
  : { message: "", name: wish?.name ?? "", show_name: wish?.showName ?? true };

/** A wish with no photo: shows on the wall at once. */
export async function addWish(slug: string, wish: WishInput): Promise<{ id: string }> {
  const row = await openFor(slug);
  if (row.mode !== "wish") throw new ServiceError(422, "Album ini hanya menerima foto.");
  await checkWords(row, wish.message);
  const sender = await senderOf(row.id, true);
  const id = crypto.randomUUID();
  await insertItem({ id, album_id: row.id, status: "ready", sender, ...wishColumns(row, wish), ...(await feedbackColumn(row, wish)) });
  return { id };
}

/** Step 1 of a photo (with its wish in a wish album): a row in "uploading" and three signed addresses the server fixed. */
export async function startAlbumUpload(slug: string, request: AlbumUpload) {
  if (!isR2Configured()) throw new ServiceError(503, "Penyimpanan foto belum disiapkan.");
  const row = await openFor(slug);
  await checkWords(row, request.wish?.message);
  const sender = row.mode === "wish" ? await senderOf(row.id, true) : null;
  const kind = kindFromMime(request.original.type);
  if (!kind) throw new ServiceError(422, "Format foto belum didukung. Gunakan JPEG, PNG, WebP, atau HEIC.");
  const id = crypto.randomUUID();
  const folder = itemFolder(row.id, id);
  const item = {
    id, album_id: row.id, status: "uploading", ...wishColumns(row, request.wish),
    original_key: `${folder}/original.${photoExtension[kind]}`, original_kind: kind, original_bytes: request.original.size,
    ...versionKeys(folder, request.versions), large_bytes: request.large.size, thumb_bytes: request.thumb.size,
    width: request.width, height: request.height, ...(sender ? { sender } : {}), ...(await feedbackColumn(row, request.wish)),
  };
  await insertItem(item);
  return {
    id,
    uploads: {
      original: await presignUpload(item.original_key, photoMime[kind], item.original_bytes),
      large: await presignUpload(item.large_key, versionMime[request.versions], item.large_bytes),
      thumb: await presignUpload(item.thumb_key, versionMime[request.versions], item.thumb_bytes),
    },
  };
}

async function itemOf(albumId: string, itemId: string): Promise<ItemRow> {
  const { data, error } = await db().from("up_items").select(ITEM_COLUMNS).eq("album_id", albumId).eq("id", itemId).maybeSingle();
  if (error) fail(error);
  if (!data) throw new ServiceError(404, "Kiriman tidak ditemukan.");
  return data as ItemRow;
}
async function forget(item: ItemRow) {
  const keys = [item.original_key, item.large_key, item.thumb_key].filter((key): key is string => !!key);
  if (keys.length) await removeObjects(keys);
  const { error } = await db().from("up_items").delete().eq("id", item.id);
  if (error) fail(error);
}

/** Step 2: the three files are there with the agreed sizes and are real photos; it then shows, on the TV too when the album says so. */
export async function finishAlbumUpload(slug: string, itemId: string): Promise<{ id: string; status: "ready" }> {
  const row = await albumRow(slug);
  if (!row) throw gone();
  if (!(await unlocked(row))) throw new ServiceError(403, "Masukkan PIN album dulu.");
  const item = await itemOf(row.id, itemId);
  if (item.status === "ready") return { id: item.id, status: "ready" };
  try {
    await verifyUpload(item.original_key!, item.original_bytes!, [item.original_kind as PhotoKind]);
    await verifyUpload(item.large_key!, item.large_bytes!, [versionKindOf(item.large_key!)]);
    await verifyUpload(item.thumb_key!, item.thumb_bytes!, [versionKindOf(item.thumb_key!)]);
  } catch (error) {
    await forget(item).catch(() => {});
    throw error;
  }
  const now = new Date().toISOString();
  const { error } = await db().from("up_items").update({ status: "ready", updated_at: now, ...(row.to_tv ? { on_tv: true, tv_at: now } : {}) }).eq("id", item.id);
  if (error) fail(error);
  return { id: item.id, status: "ready" };
}

/* ---------- the wall ---------- */

/** The wall's feed: the newest shown items (not hidden), with stable photo addresses. Open like the wall itself: it shows only what is on the screen anyway. */
export async function wallFeed(slug: string): Promise<WallFeed> {
  const row = await albumRow(slug);
  if (!row) throw gone();
  const [{ data, error }, total] = await Promise.all([
    db().from("up_items").select("id,name,show_name,message,large_key,created_at").eq("album_id", row.id).eq("status", "ready").eq("hidden", false)
      .order("created_at", { ascending: false }).limit(WALL_MOST),
    db().from("up_items").select("id", { head: true, count: "exact" }).eq("album_id", row.id).eq("status", "ready").eq("hidden", false),
  ]);
  if (error) fail(error);
  // A photo album's wall is a gallery (11 Dec 2026): its own photos, one by one, newest first, for a screen of its own.
  if (row.mode === "photo") return { album: asPublic(row), items: [], total: total.count ?? 0, phase: "photos", wishesAt: null, gallery: true, ...(await wallPhotos(row.id, row)) };
  const plan = (await wallPlans([row.id])).get(row.id);
  if (wallPhase(plan?.wishesAt) === "photos") return { album: asPublic(row), items: [], total: 0, phase: "photos", wishesAt: plan?.wishesAt ?? null, ...(await wallPhotos(plan?.wallAlbumId ?? null, row)) };
  const items = ((data ?? []) as Pick<ItemRow, "id" | "name" | "show_name" | "message" | "large_key" | "created_at">[]).map(item => ({
    id: item.id, message: item.message, at: item.created_at,
    name: item.name && nameShows(row.names, item.show_name) ? item.name : null,
    photo: item.large_key ? { large: upApi.photo(row.slug, item.id, "large"), thumb: upApi.photo(row.slug, item.id, "thumb") } : null,
  }));
  const [shows, videos] = await Promise.all([wallShows([row.id]), wallVideos([row.id])]);
  const video = videos.get(row.id);
  return {
    album: asPublic(row), items, total: total.count ?? items.length, phase: "wishes", wishesAt: plan?.wishesAt ?? null, show: shows.get(row.id) ?? "auto",
    video: video ? upApi.video(row.slug, createHash("sha256").update(video).digest("hex").slice(0, 12)) : null,
  };
}

/** What a wall plays before its wishes: the newest shown photos of its photo album, with that album's signature (else its own). */
async function wallPhotos(albumId: string | null, own: AlbumRow): Promise<{ photos: { id: string; large: string }[]; sign: { title: string; line: string } | null; photoUpload?: string | null }> {
  const ownSign = signOf({ signTitle: own.sign_title, signLine: own.sign_line });
  if (!albumId) return { photos: [], sign: ownSign };
  const { data: album } = await db().from("up_albums").select(ALBUM_COLUMNS).eq("id", albumId).maybeSingle();
  if (!album) return { photos: [], sign: ownSign };
  const source = album as AlbumRow;
  const { data, error } = await db().from("up_items").select("id").eq("album_id", source.id).eq("status", "ready").eq("hidden", false)
    .not("large_key", "is", null).order("created_at", { ascending: false }).limit(WALL_PHOTOS_MOST);
  if (error) fail(error);
  return {
    photos: ((data ?? []) as { id: string }[]).map(item => ({ id: item.id, large: upApi.photo(source.slug, item.id, "large") })),
    sign: signOf({ signTitle: source.sign_title, signLine: source.sign_line }) ?? ownSign,
    photoUpload: source.active && !source.pin_hash ? upAlbumPath(source.slug) : null,
  };
}
/** The wall plays at most this many field photos, newest first. */
const WALL_PHOTOS_MOST = 80;

/** A short-lived address of a shown item's picture, or null (hidden, still uploading, no photo, unknown). */
export async function wallPhotoUrl(slug: string, itemId: string, size: "large" | "thumb"): Promise<string | null> {
  const row = await albumRow(slug);
  if (!row || !isR2Configured()) return null;
  const { data, error } = await db().from("up_items").select("large_key,thumb_key,status,hidden").eq("album_id", row.id).eq("id", itemId).maybeSingle();
  if (error || !data || data.status !== "ready" || data.hidden) return null;
  const key = (size === "large" ? data.large_key : data.thumb_key) as string | null;
  return key ? presignDownload(key, { seconds: 3600 }) : null;
}

/* ---------- the TV ---------- */

/** The album photos marked for the TV since `since`, newest first, with their album's title and signature. None before the migration. */
export async function tvAlbumPhotos(since: string, most: number): Promise<{ id: string; caption: string; at: string; sign: { title: string; line: string } | null; upload: { path: string; label: string } | null }[]> {
  try {
    const { data, error } = await db().from("up_items").select("id,tv_at,up_albums(slug,mode,active,pin_hash,title,sign_title,sign_line)")
      .eq("on_tv", true).eq("status", "ready").eq("hidden", false).not("large_key", "is", null).gte("tv_at", since).order("tv_at", { ascending: false }).limit(most);
    if (error || !data) return [];
    type Named = { slug: string; mode: AlbumMode; active: boolean; pin_hash: string | null; title: string; sign_title: string; sign_line: string };
    return (data as unknown as { id: string; tv_at: string; up_albums: Named | Named[] | null }[]).map(row => {
      const album = Array.isArray(row.up_albums) ? row.up_albums[0] : row.up_albums;
      // An open album's photo carries a small QR to send one more (11 Dec 2026); not an album behind a PIN or closed.
      const upload = album && album.active && !album.pin_hash ? { path: upAlbumPath(album.slug), label: album.mode === "photo" ? "Upload di sini" : "Kirim harapan & foto" } : null;
      return { id: row.id, caption: album?.title ?? "Foto", at: row.tv_at, sign: album ? signOf({ signTitle: album.sign_title, signLine: album.sign_line }) : null, upload };
    });
  } catch { return []; }
}

/** The display size's place in storage of an album photo on the TV, or null. */
export async function albumPhotoLargeKey(itemId: string): Promise<string | null> {
  try {
    const { data, error } = await db().from("up_items").select("large_key").eq("id", itemId).eq("status", "ready").eq("hidden", false).maybeSingle();
    return error || !data ? null : (data.large_key as string | null);
  } catch { return null; }
}

/* ---------- the admin ---------- */

export type AdminItem = {
  id: string; status: "uploading" | "ready"; hidden: boolean; name: string; showName: boolean; message: string; createdAt: string; onTv: boolean;
  width: number | null; height: number | null; thumb: string | null; large: string | null;
  /** The answers under the wish (11 Dec 2026), or null. */
  feedback?: Feedback | null;
};

/** Every album, newest first, with how many items each holds. Null before the migration, so the admin page says so. */
export async function listAlbums(): Promise<Album[] | null> {
  const { data, error } = await db().from("up_albums").select(ALBUM_COLUMNS).order("created_at", { ascending: false });
  if (error) { if (notMigrated(error)) return null; fail(error); }
  const rows = (data ?? []) as AlbumRow[];
  const [counts, covers] = await Promise.all([Promise.all(rows.map(row => used(row.id))), Promise.all(rows.map(row => coverOf(row.id)))]);
  const ids = rows.map(row => row.id);
  const [plans, shows, videos] = await Promise.all([wallPlans(ids), wallShows(ids), wallVideos(ids)]);
  return rows.map((row, index) => ({ ...withPlan(asAlbum(row, counts[index]), plans.get(row.id)), wallShow: shows.get(row.id) ?? "auto", wallVideo: videos.has(row.id), cover: covers[index] }));
}

/** An album's newest shown photo, small, as its cover in the admin list (null: none yet, or storage not set up). */
async function coverOf(albumId: string): Promise<string | null> {
  if (!isR2Configured()) return null;
  const { data } = await db().from("up_items").select("thumb_key").eq("album_id", albumId).eq("status", "ready").eq("hidden", false)
    .not("thumb_key", "is", null).order("created_at", { ascending: false }).limit(1).maybeSingle();
  const key = (data as { thumb_key: string | null } | null)?.thumb_key;
  return key ? presignDownload(key, { seconds: 6 * 3600 }) : null;
}

async function albumById(id: string): Promise<AlbumRow> {
  const { data, error } = await db().from("up_albums").select(ALBUM_COLUMNS).eq("id", id).maybeSingle();
  if (error) fail(error);
  if (!data) throw gone();
  return data as AlbumRow;
}

function columnsOf(input: AlbumPatch) {
  return {
    ...(input.slug === undefined ? {} : { slug: input.slug }),
    ...(input.title === undefined ? {} : { title: input.title }),
    ...(input.tagline === undefined ? {} : { tagline: input.tagline }),
    ...(input.mode === undefined ? {} : { mode: input.mode }),
    ...(input.active === undefined ? {} : { active: input.active }),
    ...(input.toTv === undefined ? {} : { to_tv: input.toTv }),
    ...(input.signTitle === undefined ? {} : { sign_title: input.signTitle }),
    ...(input.signLine === undefined ? {} : { sign_line: input.signLine }),
    ...(input.names === undefined ? {} : { names: input.names }),
    ...(input.maxItems === undefined ? {} : { max_items: input.maxItems }),
    ...(input.closesAt === undefined ? {} : { closes_at: input.closesAt }),
  };
}
function slugCheck(slug: string | undefined) {
  const problem = slug === undefined ? null : slugProblem(slug);
  if (problem) throw new ServiceError(422, problem);
}
const taken = () => new ServiceError(409, "Alamat ini sudah dipakai album lain.");

export async function createAlbum(input: AlbumInput): Promise<Album> {
  slugCheck(input.slug);
  const id = crypto.randomUUID();
  const { data, error } = await db().from("up_albums")
    .insert({ id, ...columnsOf(input), pin_hash: input.pin ? pinHash(id, input.pin) : null }).select(ALBUM_COLUMNS).single();
  if (error?.code === CLASH) throw taken();
  if (error) fail(error);
  if (input.wishesAt || input.wallAlbumId) await saveWallPlan(id, { wishesAt: input.wishesAt, wallAlbumId: input.wallAlbumId });
  if (input.wishWords) await saveWishWords(id, input.wishWords);
  if (input.wallShow !== "auto") await saveWallShow(id, input.wallShow);
  return { ...withPlan(asAlbum(data as AlbumRow, 0), { wishesAt: input.wishesAt, wallAlbumId: input.wallAlbumId, wishWords: input.wishWords }), wallShow: input.wallShow };
}

export async function updateAlbum(id: string, patch: AlbumPatch): Promise<Album> {
  slugCheck(patch.slug);
  await albumById(id);
  const { data, error } = await db().from("up_albums")
    .update({ ...columnsOf(patch), ...(patch.pin === undefined ? {} : { pin_hash: patch.pin ? pinHash(id, patch.pin) : null }), updated_at: new Date().toISOString() })
    .eq("id", id).select(ALBUM_COLUMNS).single();
  if (error?.code === CLASH) throw taken();
  if (error) fail(error);
  await saveWallPlan(id, { wishesAt: patch.wishesAt, wallAlbumId: patch.wallAlbumId });
  await saveWishWords(id, patch.wishWords);
  await saveWallShow(id, patch.wallShow);
  return { ...withPlan(asAlbum(data as AlbumRow, await used(id)), (await wallPlans([id])).get(id)), wallShow: (await wallShows([id])).get(id) ?? "auto", wallVideo: (await wallVideos([id])).has(id) };
}

/** Removes an album with every item and file in it. */
export async function deleteAlbum(id: string): Promise<void> {
  await albumById(id);
  const { data, error } = await db().from("up_items").select(ITEM_COLUMNS).eq("album_id", id);
  if (error) fail(error);
  const keys = ((data ?? []) as ItemRow[]).flatMap(item => [item.original_key, item.large_key, item.thumb_key]).filter((key): key is string => !!key);
  for (let start = 0; start < keys.length; start += 900) await removeObjects(keys.slice(start, start + 900));
  const removed = await db().from("up_albums").delete().eq("id", id);
  if (removed.error) fail(removed.error);
}

async function adminItem(row: ItemRow): Promise<AdminItem> {
  const sign = async (key: string | null) => key && isR2Configured() ? presignDownload(key, { seconds: 6 * 3600 }) : null;
  return {
    id: row.id, status: row.status, hidden: row.hidden, name: row.name, showName: row.show_name, message: row.message, createdAt: row.created_at, onTv: row.on_tv,
    width: row.width, height: row.height, thumb: await sign(row.thumb_key), large: await sign(row.large_key),
  };
}

/** An album's items, newest first (finished ones; an upload left half-way is not listed). */
export async function albumItems(id: string): Promise<AdminItem[]> {
  await albumById(id);
  const { data, error } = await db().from("up_items").select(ITEM_COLUMNS).eq("album_id", id).eq("status", "ready").order("created_at", { ascending: false }).limit(5000);
  if (error) fail(error);
  const answers = await feedbackOf(id);
  return Promise.all(((data ?? []) as ItemRow[]).map(async row => ({ ...(await adminItem(row)), feedback: answers.get(row.id) ?? null })));
}
/** The feedback in an album, by item; empty before the migration. */
async function feedbackOf(albumId: string): Promise<Map<string, Feedback>> {
  const { data, error } = await db().from("up_items").select("id,feedback").eq("album_id", albumId).not("feedback", "is", null).limit(5000);
  if (error) { if (noColumn(error, "feedback")) return new Map(); fail(error); }
  return new Map(((data ?? []) as { id: string; feedback: Feedback }[]).map(row => [row.id, row.feedback]));
}

/** Hides an item (off the wall and the TV at once) or shows it again; puts its photo on the TV or takes it off. */
export async function changeItem(id: string, itemId: string, patch: { hidden?: boolean; onTv?: boolean }): Promise<AdminItem> {
  const item = await itemOf(id, itemId);
  if (patch.onTv && !item.large_key) throw new ServiceError(422, "Kiriman tanpa foto tidak bisa tampil di TV.");
  const now = new Date().toISOString();
  const { data, error } = await db().from("up_items").update({
    updated_at: now,
    ...(patch.hidden === undefined ? {} : { hidden: patch.hidden }),
    ...(patch.onTv === undefined ? {} : { on_tv: patch.onTv, tv_at: patch.onTv ? now : null }),
  }).eq("id", itemId).select(ITEM_COLUMNS).single();
  if (error) fail(error);
  return adminItem(data as ItemRow);
}

export async function removeItem(id: string, itemId: string): Promise<void> {
  await forget(await itemOf(id, itemId));
}

/** A one-hour address that downloads the original under a readable name. */
export async function itemDownload(id: string, itemId: string): Promise<string> {
  const album = await albumById(id);
  const item = await itemOf(id, itemId);
  if (!item.original_key) throw new ServiceError(404, "Kiriman ini tanpa foto.");
  return presignDownload(item.original_key, { filename: itemFileName(album.slug, item.id, photoExtension[item.original_kind as PhotoKind] ?? "jpg") });
}
