import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { mayOpenArea } from "@/lib/admin-access";
import { praWamSecret } from "@/lib/pra-wam/session-token";
import { TAGGED_CAP } from "@/lib/main-wam/momen/tagged";
import { perPersonKg } from "@/lib/main-wam/peserta/carbon";
import { personalCarbonEstimate } from "@/lib/main-wam/peserta/carbon-saya";
import {
  EMPTY_WRAPPED_VIDEO, isWrappedVideoKey, parseWrappedVideoManifest, sniffVideo, summarizeAttendance, teamPlace, topPhoto,
  WRAPPED_BOD_VIDEO, WRAPPED_VIDEO_MANIFEST_KEY, wrappedVideoAdminOf, wrappedVideoKey, wrappedVideoOf,
  type WrappedAttendance, type WrappedData, type WrappedMediaFile, type WrappedMomen, type WrappedTeam, type WrappedVideoAdmin,
  type WrappedVideoConfirm, type WrappedVideoManifest, type WrappedVideoPart, type WrappedVideoStart,
} from "@/lib/main-wam/wrapped";
import { currentAdmin } from "../admin-actor";
import { ServiceError } from "../config";
import { isR2Configured, presignDownload, presignUpload, putObject, readObject, removeObjects, uploadedStart, verifyUpload } from "../r2";
import { createPrivilegedClient } from "../supabase/admin";
import { requireMainWamApi, type MainWamContext } from "./gate";
import { groupStandings } from "./klasemen";
import { pointTotals } from "./misi/read";
import { viewAddress } from "./momen/storage";
import { loadCarbonModel } from "./peserta/carbon";
import { adhocSessions } from "./absen-dadakan";
import { attendanceOf, shownSessions } from "./read";

/*
 * WAM 2026 Wrapped v2 for the person asking, from what is saved. Each part is read on its own and fails soft: a table
 * that is not there yet, a failed read or nothing saved makes that part null (the screen says so), the others still
 * show. Only the person's own numbers and the event's totals leave here, never another person's.
 *   Kehadiran  mw_attendance against the published sessions with Absen; the most lively = the most Momen photos
 *   Momen      their shown photos (mw_photos), the reactions of others on them, the tags on others' photos (mw_photo_tags)
 *   Tim        the Klasemen (groupStandings), Riwayat poin (pointTotals), Jejak karbon (loadCarbonModel)
 */

const db = () => createPrivilegedClient();
const CHUNK = 100;
const chunks = <T,>(list: readonly T[]) => Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, index) => list.slice(index * CHUNK, (index + 1) * CHUNK));

/** A read's rows, or null when it failed (a table not there yet included). */
async function rows<T>(query: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[] | null> {
  try { const { data, error } = await query; return error ? null : ((data ?? []) as T[]); } catch { return null; }
}
async function soft<T>(work: () => Promise<T | null>): Promise<T | null> {
  try { return await work(); } catch { return null; }
}

async function attendancePart(employeeId: string): Promise<WrappedAttendance | null> {
  const [sessions, attended, adhoc] = await Promise.all([shownSessions(), attendanceOf({ employeeId }), adhocSessions()]);
  if (!sessions.migrated || !attended.migrated) return null;
  const ids = [...new Set(attended.data.map(row => row.sessionId))];
  // Photos per attended session, for "paling seru" (a failed read leaves it out, the rest still shows).
  const reads = await Promise.all(chunks(ids).map(part => rows<{ session_id: string | null }>(db().from("mw_photos").select("session_id").eq("status", "tampil").in("session_id", part).limit(20_000))));
  const photoSessions = reads.flatMap(read => (read ?? []).map(row => row.session_id));
  // An absen dadakan nobody checked in to was a mistake or a try: it is not a session someone missed.
  const extra = adhoc.data.filter(item => item.checkIns > 0).map(({ session }) => ({ ...session, status: "terbit" }));
  return summarizeAttendance([...sessions.data, ...extra], ids, photoSessions);
}

async function momenPart(employeeId: string): Promise<WrappedMomen | null> {
  const own = await rows<{ id: string; session_id: string | null; taken_at: string; file_key: string; thumb_key: string | null }>(
    db().from("mw_photos").select("id,session_id,taken_at,file_key,thumb_key").eq("owner_id", employeeId).eq("status", "tampil").limit(2000));
  if (!own) return null;
  const ownIds = new Set(own.map(photo => photo.id));

  const reactions = new Map<string, number>();
  for (const read of await Promise.all(chunks([...ownIds]).map(part => rows<{ photo_id: string }>(db().from("mw_photo_reactions").select("photo_id").in("photo_id", part).neq("employee_id", employeeId).limit(20_000))))) {
    for (const row of read ?? []) reactions.set(row.photo_id, (reactions.get(row.photo_id) ?? 0) + 1);
  }

  // Ditandai: tags on others' photos that are shown (a failed read counts 0, as the tab would show none).
  const tags = await rows<{ photo_id: string }>(db().from("mw_photo_tags").select("photo_id").eq("employee_id", employeeId).is("removed_at", null).limit(TAGGED_CAP));
  const tagIds = [...new Set((tags ?? []).map(row => row.photo_id))].filter(id => !ownIds.has(id));
  const shown = await Promise.all(chunks(tagIds).map(part => rows<{ id: string }>(db().from("mw_photos").select("id").in("id", part).eq("status", "tampil").neq("owner_id", employeeId))));
  const tagged = shown.reduce((sum, read) => sum + (read?.length ?? 0), 0);

  const best = topPhoto(own.map(photo => ({ ...photo, takenAt: photo.taken_at })), reactions);
  let top: WrappedMomen["top"] = null;
  if (best) {
    const [src, session] = await Promise.all([
      viewAddress(best.file_key, "besar").catch(() => null),
      best.session_id ? shownSessions().then(read => read.data.find(row => row.id === best.session_id)?.title ?? null).catch(() => null) : Promise.resolve(null),
    ]);
    top = { src, reactions: best.reactions, session };
  }
  return { uploaded: own.length, tagged, top };
}

async function teamPart(context: Pick<MainWamContext, "settings" | "viewer">, now: Date): Promise<WrappedTeam | null> {
  const { viewer } = context;
  const [standings, totals, carbon] = await Promise.all([
    soft(() => groupStandings()),
    soft(async () => { const read = await pointTotals(); return read.migrated ? read.data : null; }),
    soft(() => loadCarbonModel(context, now)),
  ]);
  const place = standings ? teamPlace(standings, viewer.id) : { name: null, rank: null, mates: 0 };
  const mine = totals?.get(viewer.id);
  const result = carbon?.data ? personalCarbonEstimate(carbon.data, carbon.answer) : null;
  const overall = carbon?.overall && !carbon.overall.empty ? carbon.overall : null;
  const team: WrappedTeam = {
    ...place,
    points: totals ? mine?.points ?? 0 : null,
    missions: totals ? mine?.missions ?? 0 : null,
    carbonKg: result && !result.empty ? Math.round(result.kg * 10) / 10 : null,
    carbonAverageKg: overall ? perPersonKg(overall.kg, overall.basis.people) : null,
  };
  const nothing = !team.name && team.points === null && team.carbonKg === null && team.carbonAverageKg === null;
  return nothing ? null : team;
}

/** The person's Wrapped; never throws (each part is null when it has nothing to tell). */
export async function loadWrapped(context: Pick<MainWamContext, "settings" | "viewer">, now = new Date()): Promise<WrappedData> {
  const { viewer } = context;
  const [attendance, momen, team, video] = await Promise.all([
    soft(() => attendancePart(viewer.id)),
    soft(() => momenPart(viewer.id)),
    soft(() => teamPart(context, now)),
    soft(async () => wrappedVideoOf(await readWrappedVideo())),
  ]);
  return { name: viewer.name, attendance, momen, team, video: video ?? WRAPPED_BOD_VIDEO };
}

/* ── Video penutup BOD (src/lib/main-wam/wrapped.ts) ─────────────────────────────────────────────── */

/** Two hours to finish a 300 MB upload before the confirm token runs out (the storage address itself must start within 10 minutes). */
const VIDEO_TOKEN_SECONDS = 2 * 60 * 60;
/** How long a participant's playback address stays valid: a pause, a replay, the slide left open. */
const PLAY_SECONDS = 6 * 60 * 60;
const storageNotReady = () => new ServiceError(503, "Video belum bisa diunggah karena penyimpanan berkas belum disiapkan. Hubungi tim CoE.");

/** What is kept (empty without storage, before the first upload, or when it cannot be read). */
export async function readWrappedVideo(): Promise<WrappedVideoManifest> {
  if (!isR2Configured()) return EMPTY_WRAPPED_VIDEO;
  const found = await readObject(WRAPPED_VIDEO_MANIFEST_KEY);
  if (!found) return EMPTY_WRAPPED_VIDEO;
  try { return parseWrappedVideoManifest(JSON.parse(new TextDecoder().decode(found.bytes))); } catch { return EMPTY_WRAPPED_VIDEO; }
}

async function writeWrappedVideo(manifest: WrappedVideoManifest): Promise<void> {
  await putObject(WRAPPED_VIDEO_MANIFEST_KEY, new TextEncoder().encode(JSON.stringify(manifest)), "application/json");
}

/** Admin's card: what is uploaded and whether storage is there. */
export async function wrappedVideoAdmin(): Promise<WrappedVideoAdmin> {
  return wrappedVideoAdminOf(await readWrappedVideo(), isR2Configured());
}

function videoSignature(key: string, input: WrappedVideoStart, expires: number): string {
  const secret = praWamSecret();
  if (!secret) throw new ServiceError(503, "Login WAM belum disiapkan.");
  return createHmac("sha256", secret).update(`mw-wrapped-video\0${input.part}\0${key}\0${input.size}\0${input.mime}\0${input.name}\0${expires}`).digest("hex");
}

export function wrappedVideoTokenMatches(token: string, key: string, input: WrappedVideoStart, now = Date.now()): boolean {
  const [expiresText, given] = token.split(".");
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires * 1000 < now || !/^[0-9a-f]{64}$/.test(given ?? "")) return false;
  try { return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(videoSignature(key, input, expires), "hex")); } catch { return false; }
}

/** Step one: where to put the file, and a token to confirm it with. A cover needs a video first. */
export async function startWrappedVideo(input: WrappedVideoStart): Promise<{ key: string; uploadUrl: string; token: string }> {
  if (!isR2Configured()) throw storageNotReady();
  if (input.part === "poster" && !(await readWrappedVideo()).video) throw new ServiceError(422, "Unggah videonya dulu, lalu gambar sampulnya.");
  const key = wrappedVideoKey(input.part, randomUUID(), input.mime);
  const expires = Math.floor(Date.now() / 1000) + VIDEO_TOKEN_SECONDS;
  return { key, uploadUrl: await presignUpload(key, input.mime, input.size), token: `${expires}.${videoSignature(key, input, expires)}` };
}

/** Step two: the file is there with the agreed size and is what it says; then it is used and the one it replaces removed. */
export async function confirmWrappedVideo(input: WrappedVideoConfirm): Promise<WrappedVideoAdmin> {
  if (!isR2Configured()) throw storageNotReady();
  const { key, token, ...agreed } = input;
  if (!isWrappedVideoKey(key, agreed.part) || !wrappedVideoTokenMatches(token, key, agreed)) throw new ServiceError(403, "Unggahan tidak dikenali. Ulangi dari awal.");
  const discard = () => removeObjects([key]).catch(() => undefined);
  try {
    if (agreed.part === "video") {
      const kind = sniffVideo(await uploadedStart(key, agreed.size));
      if (!kind || `video/${kind}` !== agreed.mime) throw new ServiceError(422, "Berkas bukan video MP4 atau WebM.");
    } else {
      await verifyUpload(key, agreed.size, ["webp", "png", "jpeg"]);
    }
  } catch (error) { await discard(); throw error; }
  const current = await readWrappedVideo();
  if (agreed.part === "poster" && !current.video) { await discard(); throw new ServiceError(409, "Video sudah dihapus. Unggah videonya dulu."); }
  const file: WrappedMediaFile = { key, mime: agreed.mime, size: agreed.size, name: agreed.name, version: String(Date.now()), uploadedAt: new Date().toISOString() };
  const next: WrappedVideoManifest = { ...current, [agreed.part]: file };
  try { await writeWrappedVideo(next); } catch (error) { await discard(); throw error; }
  const old = current[agreed.part]?.key;
  if (old && old !== key) await removeObjects([old]).catch(() => undefined);
  return wrappedVideoAdminOf(next, true);
}

/** Remove the video (its cover goes with it) or only the cover; the closing slide then says the video is coming. */
export async function removeWrappedVideo(part: WrappedVideoPart): Promise<WrappedVideoAdmin> {
  if (!isR2Configured()) throw storageNotReady();
  const current = await readWrappedVideo();
  const next: WrappedVideoManifest = part === "video" ? EMPTY_WRAPPED_VIDEO : { ...current, poster: null };
  await writeWrappedVideo(next);
  const gone = (part === "video" ? [current.video?.key, current.poster?.key] : [current.poster?.key]).filter((item): item is string => !!item);
  if (gone.length) await removeObjects(gone).catch(() => undefined);
  return wrappedVideoAdminOf(next, true);
}

/** A short-lived storage address for the current file of one part; null when there is none or `version` is not the current one. */
export async function wrappedVideoAddress(part: WrappedVideoPart, version: string | null): Promise<string | null> {
  const file = (await readWrappedVideo())[part];
  if (!file || !version || version !== file.version) return null;
  return presignDownload(file.key, { seconds: PLAY_SECONDS });
}

/** Who may play it: someone Main WAM is on for (the gate's own answer), or Admin WAM (the card's preview). Never throws. */
export async function mayWatchWrappedVideo(): Promise<boolean> {
  try { await requireMainWamApi(); return true; } catch { /* not someone Main WAM is on for */ }
  try {
    const actor = await currentAdmin();
    return !!actor && (actor.kind !== "person" || mayOpenArea(actor.grant, "wam"));
  } catch { return false; }
}
