import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import {
  FREE_VENUES, freeBlock, freeClosed, freePhotoKey, freePoints, freeWindow, isFreePhotoKeyOf, rideKey,
  type FreePhotoConfirm, type FreePhotoStart, type FreeQueue, type FreeReviewInput, type FreeStatus, type FreeVenue, type FreeView,
} from "@/lib/main-wam/foto-bebas";
import { triesGame } from "@/lib/main-wam/latihan";
import { praWamSecret } from "@/lib/pra-wam/session-token";
import { ServiceError } from "../config";
import { isR2Configured, presignDownload, presignUpload, removeObjects, verifyUpload } from "../r2";
import { createPrivilegedClient } from "../supabase/admin";
import { bingoHours, wahanaHours } from "./bingo-jam";
import { mwFail, mwMissing, type DbError } from "./errors";
import type { MainWamContext } from "./gate";
import { mainWamPeople } from "./people";

/*
 * Photos of rides outside the app's list on the server (rules: src/lib/main-wam/foto-bebas.ts; table mw_free_photos,
 * migration 202612290040). Two steps like the other photos: the server names a key and signs it with the ride's name
 * and size, the browser puts the JPEG into private storage, the server checks its first bytes and keeps it "ditinjau".
 * Before the migration the readers answer null and the screens stay as they were.
 */

const db = () => createPrivilegedClient();
const MIGRATION = "202612290040_main_wam_foto_bebas.sql";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_SECONDS = 15 * 60;
const COLUMNS = "id,ride_name,ride_key,employee_id,status,review_note,created_at";

type Row = { id: string; ride_name: string; ride_key: string; employee_id: string; status: FreeStatus; review_note: string | null; created_at: string };
type Result = { data: unknown; error: DbError | null };

const unknownUpload = () => new ServiceError(403, "Unggahan tidak dikenali. Ulangi dari awal.");
const CLOSED = { belum: "Foto bisa dikirim setelah sesi dimulai.", selesai: "Waktu mengirim foto sudah habis." };
const discard = (key: string) => (isR2Configured() ? removeObjects([key]).catch(() => undefined) : Promise.resolve());
function must<T>(result: Result): T[] {
  if (result.error) mwFail(result.error, MIGRATION);
  return (result.data ?? []) as T[];
}

function myGroupId(context: MainWamContext): string {
  const id = context.viewer.group?.id;
  if (!id || !UUID.test(id)) throw new ServiceError(403, "Kamu belum masuk kelompok. Hubungi panitia.");
  return id;
}

const hoursOf = (venue: FreeVenue) => (venue === "bns" ? bingoHours() : wahanaHours());
const openOf = async (context: MainWamContext, venue: FreeVenue) => freeWindow(venue, await hoursOf(venue), triesGame(context, venue === "bns" ? "night-bingo" : "wahana"));
const readGroup = (venue: FreeVenue, groupId: string) =>
  db().from("mw_free_photos").select(COLUMNS).eq("venue", venue).eq("group_id", groupId).order("created_at", { ascending: false }).limit(200);

/** The names a member finds in the app for this place: BNS missions with their attraction, or the rides that are open. */
async function listedNames(venue: FreeVenue): Promise<string[]> {
  if (venue === "bns") {
    const { data, error } = await db().from("mw_bingo_cells").select("*").limit(16);
    return error ? [] : ((data ?? []) as { title: string; place_name?: string | null }[]).flatMap(cell => [cell.title, cell.place_name ?? ""]).filter(Boolean);
  }
  const { data, error } = await db().from("mw_wahana_rides").select("name,active,is_reserve").limit(500);
  return error ? [] : ((data ?? []) as { name: string; active: boolean | null; is_reserve: boolean | null }[]).filter(ride => ride.active !== false && ride.is_reserve !== true).map(ride => ride.name);
}

/** What my kelompok sent at this place; null without a saved kelompok or before the migration (the section stays away). */
export async function freeView(context: MainWamContext, venue: FreeVenue): Promise<FreeView | null> {
  const groupId = context.viewer.group?.id;
  if (!groupId || !UUID.test(groupId)) return null;
  const [result, open, people] = await Promise.all([
    Promise.resolve(readGroup(venue, groupId)).catch(() => ({ data: null, error: { code: "", message: "" } })),
    openOf(context, venue),
    mainWamPeople().catch(() => new Map<string, { name: string }>()),
  ]);
  if (result.error) return null;
  const rows = (result.data ?? []) as Row[];
  return {
    venue, sample: false, ready: isR2Configured(), open, points: freePoints(rows.filter(row => row.status === "sah").map(row => row.ride_key)),
    photos: rows.map(row => ({ id: row.id, name: row.ride_name, sender: people.get(row.employee_id)?.name ?? "Peserta", status: row.status, note: row.review_note ?? "", at: row.created_at })),
  };
}

/* ── Sending ──────────────────────────────────────────────────────────────────────────────────── */

function signature(parts: { venue: FreeVenue; groupId: string; ride: string; key: string; size: number; expires: number }): string {
  const secret = praWamSecret();
  if (!secret) throw new ServiceError(503, "Unggahan berkas belum bisa dipakai. Hubungi tim CoE.");
  return createHmac("sha256", secret).update(["mw-foto-bebas", parts.venue, parts.groupId, parts.ride, parts.key, parts.size, parts.expires].join("\0")).digest("hex");
}
function tokenMatches(token: string, parts: Omit<Parameters<typeof signature>[0], "expires">, now: number): boolean {
  const [expiresText, given] = token.split(".");
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires * 1000 < now || !/^[0-9a-f]{64}$/.test(given ?? "")) return false;
  return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(signature({ ...parts, expires }), "hex"));
}

/** Refuses outside the hours, for a ride on the app's list, one already sent, and past the limit. */
async function refuse(context: MainWamContext, venue: FreeVenue, groupId: string, name: string, now: number, step: "mulai" | "kirim"): Promise<void> {
  const [open, listed, sent] = await Promise.all([openOf(context, venue), listedNames(venue), readGroup(venue, groupId)]);
  const rows = must<Row>(sent);
  // A photo that was on its way when the time ran out still counts: its token was signed in time (15 minutes at most).
  const shut = step === "mulai" ? freeClosed(open, now) : null;
  if (shut) throw new ServiceError(409, CLOSED[shut]);
  const block = freeBlock(venue, name, listed, rows.map(row => ({ rideKey: row.ride_key, status: row.status })));
  if (block) throw new ServiceError(409, block);
}

export async function startFreePhoto(context: MainWamContext, venue: FreeVenue, input: FreePhotoStart, now = Date.now()): Promise<{ key: string; uploadUrl: string; token: string }> {
  const groupId = myGroupId(context);
  if (!isR2Configured()) throw new ServiceError(503, "Penyimpanan foto belum disiapkan. Hubungi tim CoE.");
  await refuse(context, venue, groupId, input.name, now, "mulai");
  const key = freePhotoKey(venue, groupId, randomUUID());
  const expires = Math.floor(now / 1000) + TOKEN_SECONDS;
  return { key, uploadUrl: await presignUpload(key, "image/jpeg", input.size), token: `${expires}.${signature({ venue, groupId, ride: rideKey(input.name), key, size: input.size, expires })}` };
}

/** The upload checked and kept for the panitia. Two members sending the same ride at once: the second loses on the unique index. */
export async function confirmFreePhoto(context: MainWamContext, venue: FreeVenue, input: FreePhotoConfirm, now = Date.now()): Promise<FreeView | null> {
  const groupId = myGroupId(context);
  const ride = rideKey(input.name);
  if (!isFreePhotoKeyOf(input.key, venue, groupId) || !tokenMatches(input.token, { venue, groupId, ride, key: input.key, size: input.size }, now)) throw unknownUpload();
  try {
    await refuse(context, venue, groupId, input.name, now, "kirim");
    const kind = await verifyUpload(input.key, input.size, ["jpeg", "png", "webp", "heic"]);
    if (kind !== "jpeg") throw new ServiceError(422, "Isi berkas bukan foto JPEG. Ambil ulang fotonya.");
  } catch (error) { await discard(input.key); throw error; }
  const { error } = await db().from("mw_free_photos").insert({ venue, group_id: groupId, employee_id: context.viewer.id, ride_name: input.name, ride_key: ride, file_key: input.key, status: "ditinjau" }).select("id");
  if (error) {
    await discard(input.key);
    if (error.code === "23505") throw new ServiceError(409, `Kelompokmu sudah mengirim foto ${input.name}. Pilih wahana lain.`);
    mwFail(error, MIGRATION);
  }
  return freeView(context, venue);
}

/* ── Panitia ──────────────────────────────────────────────────────────────────────────────────── */

/** The photos of one place that wait, oldest first, or the approved ones, newest first; null before the migration. */
export async function freeQueue(venue: FreeVenue, status: "ditinjau" | "sah" = "ditinjau"): Promise<FreeQueue | null> {
  const waiting: Result = await db().from("mw_free_photos").select(`${COLUMNS},group_id,file_key`).eq("venue", venue).eq("status", status).order("created_at", { ascending: status === "ditinjau" }).limit(200);
  if (waiting.error && mwMissing(waiting.error)) return null;
  const rows = must<Row & { group_id: string; file_key: string }>(waiting);
  if (!rows.length) return { venue, items: [] };
  const [groupsR, people] = await Promise.all([db().from("mw_groups").select("id,number,name").limit(200), mainWamPeople().catch(() => new Map<string, { name: string }>())]);
  const groups = new Map(must<{ id: string; number: number; name: string }>(groupsR).map(group => [group.id, `Kelompok ${group.number} ${group.name}`]));
  return {
    venue,
    items: await Promise.all(rows.map(async row => ({
      id: row.id, name: row.ride_name, groupLabel: groups.get(row.group_id) ?? "Kelompok", sender: people.get(row.employee_id)?.name ?? "Peserta", at: row.created_at,
      photoUrl: isR2Configured() ? await presignDownload(row.file_key, { seconds: 1800 }).catch(() => null) : null,
    }))),
  };
}

/** One decision on a waiting photo, or an approval taken back; 409 when another panitia was faster. */
export async function reviewFreePhoto(context: MainWamContext, venue: FreeVenue, input: FreeReviewInput, now = Date.now()): Promise<FreeQueue | null> {
  const undo = input.status === "ditinjau";
  const updated = must<{ id: string }>(await db().from("mw_free_photos")
    .update({ status: input.status, review_note: input.status === "ditolak" ? input.note : null, reviewed_by: undo ? null : context.viewer.id, reviewed_at: undo ? null : new Date(now).toISOString() })
    .eq("id", input.id).eq("venue", venue).eq("status", undo ? "sah" : "ditinjau").select("id"));
  if (!updated.length) throw new ServiceError(409, undo ? "Persetujuan foto ini sudah dibatalkan." : "Foto ini sudah diperiksa panitia lain.");
  return freeQueue(venue);
}

/** How many photos wait at each place; 0 before the migration. */
export async function freeWaiting(): Promise<Record<FreeVenue, number>> {
  const counts = await Promise.all(FREE_VENUES.map(async venue => {
    const { count, error } = await db().from("mw_free_photos").select("id", { count: "exact", head: true }).eq("venue", venue).eq("status", "ditinjau");
    if (error && !mwMissing(error)) throw new Error("foto bebas");
    return count ?? 0;
  }));
  return { bns: counts[0], jtp1: counts[1] };
}
