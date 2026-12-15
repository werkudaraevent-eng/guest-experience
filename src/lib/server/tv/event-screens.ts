import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { sniffPhoto } from "@/lib/image-signature";
import { sniffVideo } from "@/lib/pra-wam/tv";
import { screenApi } from "@/lib/routes";
import { nextScene, sceneFileTypes, type EventScreen, type Scene, type SceneInput, type SceneKind } from "@/lib/tv/event-screen";
import { rateLimitSecret, ServiceError } from "../config";
import { databaseError } from "../http";
import { isR2Configured, presignDownload, presignUpload, removeObjects, uploadedStart } from "../r2";
import { createPrivilegedClient } from "../supabase/admin";

/* Layar acara (15 Des 2026): the screens and their scenes; see lib/tv/event-screen.ts. */

const db = () => createPrivilegedClient();
export const SCREEN_MIGRATION = "tv/202612150004_tv_layar_acara.sql";
const notMigrated = (error: { code?: string } | null) => !!error && ["42P01", "PGRST205"].includes(error.code ?? "");
function fail(error: { message?: string; code?: string }): never {
  if (notMigrated(error)) throw new ServiceError(503, `Layar acara menunggu migrasi ${SCREEN_MIGRATION}.`);
  databaseError({ message: error.message ?? "", code: error.code });
}
type ScreenRow = { id: string; slug: string; title: string; live_scene: string | null; auto: boolean; changed_at: string };
type SceneRow = { id: string; kind: SceneKind; title: string; source: string; caption: string; seconds: number; loop: boolean; sort: number; status: string };
type FileRow = { id: string; scene_id: string; key: string };
const SCREEN_COLUMNS = "id,slug,title,live_scene,auto,changed_at";
const SCENE_COLUMNS = "id,kind,title,source,caption,seconds,loop,sort,status";

async function scenesOf(screen: ScreenRow): Promise<Scene[]> {
  const { data, error } = await db().from("tv_event_scenes").select(SCENE_COLUMNS).eq("screen_id", screen.id).eq("status", "ready").order("sort").order("created_at");
  if (error) fail(error);
  const rows = (data ?? []) as SceneRow[];
  const files = await filesOf(rows.map(row => row.id));
  return rows.map(row => ({
    id: row.id, kind: row.kind, title: row.title, source: row.source, caption: row.caption, seconds: row.seconds, loop: row.loop,
    files: files.filter(file => file.scene_id === row.id).map(file => screenApi.file(screen.slug, file.id)),
  }));
}
/** The ready files of these scenes, in their order. */
async function filesOf(sceneIds: string[], all = false): Promise<FileRow[]> {
  if (!sceneIds.length) return [];
  let query = db().from("tv_event_scene_files").select("id,scene_id,key").in("scene_id", sceneIds).order("sort");
  if (!all) query = query.eq("status", "ready");
  const { data, error } = await query;
  if (error) fail(error);
  return (data ?? []) as FileRow[];
}
async function asScreen(row: ScreenRow): Promise<EventScreen> {
  return { id: row.id, slug: row.slug, title: row.title, live: row.live_scene, auto: row.auto, changedAt: row.changed_at, scenes: await scenesOf(row) };
}

/** The screen as the screen page reads it (open: it shows only what is on the screen anyway). */
export async function screenFeed(slug: string): Promise<EventScreen | null> {
  const { data, error } = await db().from("tv_event_screens").select(SCREEN_COLUMNS).eq("slug", slug.toLowerCase()).maybeSingle();
  if (error) { if (notMigrated(error)) return null; fail(error); }
  return data ? asScreen(data as ScreenRow) : null;
}
/** A short-lived address of one of the screen's files, or null. */
export async function sceneFileUrl(slug: string, fileId: string): Promise<string | null> {
  if (!isR2Configured()) return null;
  const screen = await screenFeed(slug);
  const own = screenApi.file(slug.toLowerCase(), fileId);
  if (!screen?.scenes.some(scene => scene.files.includes(own))) return null;
  const { data } = await db().from("tv_event_scene_files").select("key").eq("id", fileId).maybeSingle();
  return data?.key ? presignDownload(data.key as string, { seconds: 6 * 3600 }) : null;
}

/* ---------- the admin ---------- */

export async function listScreens(): Promise<{ id: string; slug: string; title: string; scenes: number }[] | null> {
  const { data, error } = await db().from("tv_event_screens").select("id,slug,title,tv_event_scenes(count)").order("created_at", { ascending: false });
  if (error) { if (notMigrated(error)) return null; fail(error); }
  return ((data ?? []) as unknown as { id: string; slug: string; title: string; tv_event_scenes: { count: number }[] }[])
    .map(row => ({ id: row.id, slug: row.slug, title: row.title, scenes: row.tv_event_scenes?.[0]?.count ?? 0 }));
}
async function screenRow(id: string): Promise<ScreenRow> {
  const { data, error } = await db().from("tv_event_screens").select(SCREEN_COLUMNS).eq("id", id).maybeSingle();
  if (error) fail(error);
  if (!data) throw new ServiceError(404, "Layar ini tidak ditemukan. Muat ulang halaman.");
  return data as ScreenRow;
}
export async function screenById(id: string): Promise<EventScreen> { return asScreen(await screenRow(id)); }
export async function createScreen(input: { slug: string; title: string }): Promise<EventScreen> {
  const { data, error } = await db().from("tv_event_screens").insert({ slug: input.slug, title: input.title }).select(SCREEN_COLUMNS).single();
  if (error?.code === "23505") throw new ServiceError(409, "Alamat ini sudah dipakai layar lain.");
  if (error) fail(error);
  return asScreen(data as ScreenRow);
}
export async function changeScreen(id: string, patch: { live?: string | null; auto?: boolean; title?: string; order?: string[] }): Promise<EventScreen> {
  const row = await screenRow(id);
  if (patch.order) await Promise.all(patch.order.map((sceneId, sort) => db().from("tv_event_scenes").update({ sort }).eq("id", sceneId).eq("screen_id", id)));
  const change: Record<string, unknown> = {};
  if (patch.live !== undefined) change.live_scene = patch.live;
  if (patch.auto !== undefined) change.auto = patch.auto;
  if (patch.title !== undefined) change.title = patch.title;
  if (Object.keys(change).length || patch.order) {
    const { error } = await db().from("tv_event_screens").update({ ...change, changed_at: new Date().toISOString() }).eq("id", row.id);
    if (error) fail(error);
  }
  return screenById(id);
}
/** The screen moves on (the operator's Berikutnya, auto mode, a video that ended). `from`: only if that scene is still live. */
export async function advanceScreen(slug: string, from: string): Promise<void> {
  const screen = await screenFeed(slug);
  if (!screen || screen.live !== from) return;
  // The open screen page may only move on in auto mode or after a video that plays once; the operator uses the admin.
  const live = screen.scenes.find(scene => scene.id === from);
  if (!screen.auto && !(live?.kind === "video" && !live.loop)) return;
  await changeScreen(screen.id, { live: nextScene(screen.scenes, screen.live) });
}
export async function deleteScreen(id: string): Promise<void> {
  const { data: scenes } = await db().from("tv_event_scenes").select("id").eq("screen_id", id);
  const keys = (await filesOf(((scenes ?? []) as { id: string }[]).map(scene => scene.id), true)).map(file => file.key);
  const { error } = await db().from("tv_event_screens").delete().eq("id", id);
  if (error) fail(error);
  if (keys.length && isR2Configured()) await removeObjects(keys).catch(() => undefined);
}

const sign = (fileId: string, key: string, size: number, expires: number) =>
  createHmac("sha256", rateLimitSecret()).update(`screen-file\0${fileId}\0${key}\0${size}\0${expires}`).digest("hex");
/** A new scene: ready at once, or (a video, or one or more pictures) waiting for its files, with where to send each. */
export async function addScene(screenId: string, input: SceneInput): Promise<{ scene: string; uploads: { file: string; uploadUrl: string; token: string }[] }> {
  await screenRow(screenId);
  if (input.files.length && !isR2Configured()) throw new ServiceError(503, "Penyimpanan belum disiapkan.");
  const { count } = await db().from("tv_event_scenes").select("id", { head: true, count: "exact" }).eq("screen_id", screenId);
  const id = crypto.randomUUID();
  const { error } = await db().from("tv_event_scenes").insert({
    id, screen_id: screenId, kind: input.kind, title: input.title, source: input.source, caption: input.caption, seconds: input.seconds,
    loop: input.loop, sort: count ?? 0, status: input.files.length ? "uploading" : "ready",
  });
  if (error) fail(error);
  const expires = Math.floor(Date.now() / 1000) + 2 * 3600;
  const files = input.files.map((file, sort) => {
    const fileId = crypto.randomUUID();
    return { id: fileId, scene_id: id, key: `tv/acara/${screenId}/${id}/${fileId}.${sceneFileTypes[file.mime]}`, mime: file.mime, size: file.size, sort };
  });
  if (files.length) {
    const { error: listed } = await db().from("tv_event_scene_files").insert(files);
    if (listed) fail(listed);
  }
  const uploads = await Promise.all(files.map(async file => ({
    file: file.id, uploadUrl: await presignUpload(file.key, file.mime, file.size), token: `${expires}.${file.size}.${sign(file.id, file.key, file.size, expires)}`,
  })));
  return { scene: id, uploads };
}
/** Every file of the scene is there, the agreed size, really a video or a picture: the scene is ready. */
export async function confirmSceneFiles(screenId: string, sceneId: string, sent: { file: string; token: string }[]): Promise<EventScreen> {
  const { data: scene, error } = await db().from("tv_event_scenes").select("kind").eq("id", sceneId).eq("screen_id", screenId).maybeSingle();
  if (error) fail(error);
  if (!scene) throw new ServiceError(404, "Adegan ini tidak ditemukan. Muat ulang halaman.");
  const files = await filesOf([sceneId], true);
  const drop = async (why: string) => {
    if (isR2Configured()) await removeObjects(files.map(file => file.key)).catch(() => undefined);
    await db().from("tv_event_scenes").delete().eq("id", sceneId);
    throw new ServiceError(422, why);
  };
  for (const file of files) {
    const token = sent.find(item => item.file === file.id)?.token ?? "";
    const [expiresText, sizeText, given] = token.split(".");
    const expires = Number(expiresText), size = Number(sizeText);
    const expected = Number.isInteger(expires) && expires * 1000 > Date.now() && /^[0-9a-f]{64}$/.test(given ?? "") ? sign(file.id, file.key, size, expires) : "";
    if (!expected || !timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(expected, "hex"))) throw new ServiceError(403, "Unggahan tidak dikenali. Ulangi dari awal.");
    const start = await uploadedStart(file.key, size);
    if (scene.kind === "video" ? !sniffVideo(start) : !sniffPhoto(start)) await drop(scene.kind === "video" ? "Berkas bukan video MP4 atau WebM." : "Ada berkas yang bukan gambar JPG, PNG, atau WebP.");
  }
  const { error: filesReady } = await db().from("tv_event_scene_files").update({ status: "ready" }).eq("scene_id", sceneId);
  if (filesReady) fail(filesReady);
  const { error: ready } = await db().from("tv_event_scenes").update({ status: "ready" }).eq("id", sceneId);
  if (ready) fail(ready);
  return changeScreen(screenId, {});
}
export async function deleteScene(screenId: string, sceneId: string): Promise<EventScreen> {
  const keys = (await filesOf([sceneId], true)).map(file => file.key);
  const { error } = await db().from("tv_event_scenes").delete().eq("id", sceneId).eq("screen_id", screenId);
  if (error) fail(error);
  if (keys.length && isR2Configured()) await removeObjects(keys).catch(() => undefined);
  const row = await screenRow(screenId);
  return changeScreen(screenId, row.live_scene === sceneId ? { live: null } : {});
}
