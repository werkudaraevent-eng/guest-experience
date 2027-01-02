import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import {
  bestStatus, isLiveSlot, isWahanaPhotoKeyOf, personRides, rideUsers, sampleWahanaControlView, sampleWahanaView,
  WAHANA_HOLD_MINUTES, WAHANA_RIDES_PER_PERSON, WAHANA_TIERS, wahanaClosed, wahanaPhotoKey,
  type WahanaControlInput, type WahanaControlView, type WahanaPhotoConfirm, type WahanaPhotoStart, type WahanaQueueItem, type WahanaSent, type WahanaSlotRow,
  type WahanaStatus, type WahanaSubmissionRow, type WahanaTierName, type WahanaView,
} from "@/lib/main-wam/wahana";
import { triesGame } from "@/lib/main-wam/latihan";
import { doubtNote, type VerifierResult } from "@/lib/main-wam/misi/verify";
import { praWamSecret } from "@/lib/pra-wam/session-token";
import { askAssistant } from "../ai/assistant";
import { ServiceError } from "../config";
import { isR2Configured, presignDownload, presignUpload, removeObjects, verifyUpload } from "../r2";
import { createPrivilegedClient } from "../supabase/admin";
import { wahanaHours } from "./bingo-jam";
import { demoOn } from "./demo";
import { mwFail, mwMissing, type DbError } from "./errors";
import type { MainWamContext } from "./gate";
import { AI_PHOTO_TIMEOUT_MS, loadAiPrompt, parseVerdictJson, PHOTO_TEXT_IS_DATA } from "./misi/ai-verifier";
import { mainWamPeople } from "./people";

/*
 * Wahana Jatim Park 1 on the server (rules in src/lib/main-wam/wahana.ts). The participant's screen reads the rides,
 * their kelompok's slots and photos; a member claims a slot (POST wahana/{ride}/slot) and sends a ride photo in two
 * steps like the Foto kelompok: the server names a key under main-wam/wahana/<group>/ and signs its size, the
 * browser puts the JPEG into private storage, the server checks its first bytes and keeps it as "ditinjau"; then
 * the AI looks (owner, 2 Jan 2027, as in Bingo): sure is "sah", clearly wrong is "ditolak", a doubt waits. The
 * panitia's screen reads the photos waiting and makes them "sah" or "ditolak" (the columns the Klasemen reads),
 * and switches a ride off and on. A slot over the limit is taken back right after it is written (two members
 * claiming the last slot at once: the later claim loses), so no function in the database is needed.
 */

const db = () => createPrivilegedClient();
const MIGRATION = "202612190003_main_wam_games.sql";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_SECONDS = 15 * 60;
const RIDE_COLUMNS = "id,name,tier,points,height_req,photo_rule,slots_per_group,active,is_reserve,sort";
const SLOT_COLUMNS = "id,ride_id,employee_id,claimed_at,expires_at,released_at";
const SUBMISSION_COLUMNS = "id,ride_id,employee_id,photographer_id,status,review_note,created_at";

type RideRow = { id: string; name: string; tier: string; points: number | null; height_req: string | null; photo_rule: string | null; slots_per_group: number | null; active: boolean | null; is_reserve: boolean | null; sort: number | null; image_key?: string | null; about?: string | null };
type Result = { data: unknown; error: DbError | null };

const notMember = () => new ServiceError(403, "Kamu belum masuk kelompok. Hubungi panitia.");
const noRide = () => new ServiceError(404, "Wahana tidak ditemukan. Muat ulang halaman.");
const rideOff = () => new ServiceError(409, "Wahana ini sedang dinonaktifkan panitia.");
const noStorage = () => new ServiceError(503, "Penyimpanan foto belum disiapkan. Hubungi tim CoE.");
const unknownUpload = () => new ServiceError(403, "Unggahan tidak dikenali. Ulangi dari awal.");
const closed = { belum: "Slot baru bisa diambil setelah sesi dimulai.", selesai: "Waktu Jatim Park Time Bank Race sudah habis. Slot tidak bisa diambil lagi." };
const trialOf = (context: MainWamContext) => triesGame(context, "wahana");
const slotGone = () => new ServiceError(409, "Slot wahana ini sudah lepas. Ambil slot lagi lalu kirim foto.");

/** Rows, or 503 (menunggu migrasi) / the database's refusal. */
function must<T>(result: Result): T[] {
  if (result.error) mwFail(result.error, MIGRATION);
  return (result.data ?? []) as T[];
}
const tierOf = (value: string): WahanaTierName => (WAHANA_TIERS as readonly string[]).includes(value) ? value as WahanaTierName : "Santai";
const statusOf = (value: string): WahanaStatus => (value === "sah" || value === "ditolak" ? value : "ditinjau");
const discard = (key: string | null | undefined) => (key && isR2Configured() ? removeObjects([key]).catch(() => undefined) : Promise.resolve());

/** My kelompok (a saved one), or 403. */
function myGroup(context: MainWamContext) {
  const group = context.viewer.group;
  if (!group || !UUID.test(group.id)) throw notMember();
  return group;
}

/** Every ride; `migrated: false` before migration 202612190003. Without 0005 there is no image_key, without 202612280090 no about. */
async function readRides(): Promise<{ migrated: boolean; rows: RideRow[] }> {
  const read = (columns: string) => db().from("mw_wahana_rides").select(columns).order("sort").limit(200);
  let result: Result = await read(`${RIDE_COLUMNS},image_key,about`);
  if (result.error && mwMissing(result.error)) result = await read(`${RIDE_COLUMNS},image_key`);
  if (result.error && mwMissing(result.error)) result = await read(RIDE_COLUMNS);
  if (result.error && mwMissing(result.error)) return { migrated: false, rows: [] };
  return { migrated: true, rows: must<RideRow>(result) };
}

async function readRide(rideId: string): Promise<RideRow> {
  if (!UUID.test(rideId)) throw noRide();
  const rows = must<RideRow>(await db().from("mw_wahana_rides").select(RIDE_COLUMNS).eq("id", rideId).limit(1));
  const ride = rows[0];
  if (!ride || ride.is_reserve === true) throw noRide();
  if (ride.active === false) throw rideOff();
  return ride;
}

/** My kelompok's live-or-not slots that were never released, and all its photos. */
async function groupPlay(groupId: string): Promise<{ slots: WahanaSlotRow[]; submissions: WahanaSubmissionRow[] }> {
  const [slots, submissions] = await Promise.all([
    db().from("mw_wahana_slots").select(SLOT_COLUMNS).eq("group_id", groupId).is("released_at", null).limit(2000),
    db().from("mw_wahana_submissions").select(SUBMISSION_COLUMNS).eq("group_id", groupId).order("created_at", { ascending: false }).limit(2000),
  ]);
  return { slots: must<WahanaSlotRow>(slots), submissions: must<WahanaSubmissionRow>(submissions) };
}

/** An image key as an address the page can show: a short-lived signed one for stored photos. */
async function imageUrl(key: string | null | undefined, seconds = 3600): Promise<string | null> {
  if (!key) return null;
  if (key.startsWith("/") || /^https:\/\//.test(key)) return key;
  if (!isR2Configured()) return null;
  try { return await presignDownload(key, { seconds }); } catch { return null; }
}

/* ── The participant's screen ─────────────────────────────────────────────────────────────────── */

/** What Wahana shows me. Mode demo with no rides saved (or a sample kelompok) shows the sample instead. */
export async function wahanaView(context: MainWamContext, now = Date.now()): Promise<WahanaView> {
  const group = context.viewer.group;
  const realGroup = !!group && UUID.test(group.id);
  const [rides, hours] = await Promise.all([readRides(), wahanaHours(now)]);
  if ((!rides.rows.length || (group && !realGroup)) && (await demoOn())) return sampleWahanaView();
  const shown = rides.rows.filter(ride => ride.is_reserve !== true);
  const ready = rides.migrated && isR2Configured();
  const me = context.viewer.id;

  if (!realGroup || !rides.migrated) {
    return {
      hours, trial: trialOf(context), sample: false, ready, group: null, points: 0, members: [], submissions: [],
      rides: await Promise.all(shown.map(async ride => rideView(ride, await imageUrl(ride.image_key), [], [], me, new Map(), now))),
    };
  }

  const [play, membersR, adjustmentsR, people] = await Promise.all([
    groupPlay(group.id),
    db().from("mw_group_members").select("employee_id").eq("group_id", group.id).limit(200),
    db().from("mw_group_point_adjustments").select("points").eq("group_id", group.id).eq("source", "wahana").limit(500),
    mainWamPeople().catch(() => new Map<string, { name: string }>()),
  ]);
  const nameOf = new Map<string, string>();
  for (const row of must<{ employee_id: string }>(membersR)) nameOf.set(row.employee_id, people.get(row.employee_id)?.name ?? "Peserta");
  const name = (id: string) => nameOf.get(id) ?? people.get(id)?.name ?? "Peserta";

  // Points as the Klasemen counts them: each ride with a "sah" photo once, and the panitia's Wahana adjustments.
  const ridePoints = new Map(rides.rows.map(ride => [ride.id, ride.points ?? 0]));
  const sahRides = new Set(play.submissions.filter(row => row.status === "sah").map(row => row.ride_id));
  const adjustments = adjustmentsR.error ? [] : ((adjustmentsR.data ?? []) as { points: number | null }[]);
  const points = [...sahRides].reduce((sum, id) => sum + (ridePoints.get(id) ?? 0), 0) + adjustments.reduce((sum, row) => sum + (row.points ?? 0), 0);
  const rideName = new Map(rides.rows.map(ride => [ride.id, ride.name]));

  return {
    hours, trial: trialOf(context), sample: false, ready, group: { id: group.id, number: group.number, name: group.name }, points,
    members: [...nameOf.keys()].map(id => ({ id, name: name(id), count: personRides(id, play.slots, play.submissions, now).size }))
      .sort((a, b) => a.name.localeCompare(b.name, "id")),
    rides: await Promise.all(shown.map(async ride => rideView(ride, await imageUrl(ride.image_key), play.slots, play.submissions, me, nameOf, now))),
    submissions: play.submissions.map(row => ({
      id: row.id, rideId: row.ride_id, rideName: rideName.get(row.ride_id) ?? "Wahana", riderName: name(row.employee_id),
      status: statusOf(row.status), note: row.status === "ditolak" ? row.review_note ?? "" : "", at: row.created_at,
    })),
  };
}

function rideView(ride: RideRow, image: string | null, slots: WahanaSlotRow[], submissions: WahanaSubmissionRow[], me: string, names: Map<string, string>, now: number) {
  const live = slots.filter(slot => slot.ride_id === ride.id && isLiveSlot(slot, now));
  const mine = live.find(slot => slot.employee_id === me) ?? null;
  return {
    id: ride.id, name: ride.name, tier: tierOf(ride.tier), points: ride.points ?? 0,
    heightReq: ride.height_req ?? "", ...(ride.about ? { about: ride.about } : {}), photoRule: ride.photo_rule ?? "", active: ride.active !== false, imageUrl: image,
    slotsTotal: Math.max(0, ride.slots_per_group ?? 0), slotsTaken: rideUsers(ride.id, slots, submissions, now).size,
    mine: !!mine, myExpiresAt: mine?.expires_at ?? null,
    holders: [...new Set(live.map(slot => slot.employee_id))].map(id => ({ id, name: names.get(id) ?? "Peserta", me: id === me })),
    groupStatus: bestStatus(submissions.filter(row => row.ride_id === ride.id).map(row => row.status)),
  };
}

/* ── Claiming a slot ──────────────────────────────────────────────────────────────────────────── */

/**
 * Take a slot on a ride for 45 minutes, while the session runs. Refused when I already rode it (photo sent), when I reached 3 rides, or when
 * my kelompok's slots for it are used up. My other live slot is released (one at a time). Holding it already: no change.
 */
export async function claimWahanaSlot(context: MainWamContext, rideId: string, now = Date.now()): Promise<WahanaView> {
  const group = myGroup(context);
  const me = context.viewer.id;
  const ride = await readRide(rideId);
  const [play, hours] = await Promise.all([groupPlay(group.id), wahanaHours(now)]);
  const live = play.slots.filter(slot => isLiveSlot(slot, now));
  if (live.some(slot => slot.ride_id === ride.id && slot.employee_id === me)) return wahanaView(context, now);
  const shut = wahanaClosed(hours, now, trialOf(context));
  if (shut) throw new ServiceError(409, closed[shut]);
  if (play.submissions.some(row => row.ride_id === ride.id && row.employee_id === me && row.status !== "ditolak")) {
    throw new ServiceError(409, "Foto kamu di wahana ini sudah terkirim. Pilih wahana lain.");
  }
  if (personRides(me, play.slots, play.submissions, now, false).size >= WAHANA_RIDES_PER_PERSON) {
    throw new ServiceError(409, `Kamu sudah naik ${WAHANA_RIDES_PER_PERSON} wahana berbeda.`);
  }
  const limit = Math.max(0, ride.slots_per_group ?? 0);
  const full = () => new ServiceError(409, "Slot kelompok untuk wahana ini sudah penuh.");
  if (rideUsers(ride.id, play.slots, play.submissions, now).size >= limit) throw full();

  // One live slot at a time: the one I held elsewhere goes first.
  const at = new Date(now).toISOString();
  const released = await db().from("mw_wahana_slots").update({ released_at: at }).eq("employee_id", me).is("released_at", null).select("id");
  if (released.error) mwFail(released.error, MIGRATION);
  const inserted = must<{ id: string }>(await db().from("mw_wahana_slots").insert({
    ride_id: ride.id, group_id: group.id, employee_id: me, claimed_at: at,
    expires_at: new Date(now + WAHANA_HOLD_MINUTES * 60_000).toISOString(),
  }).select("id"));
  const mineId = inserted[0]?.id;

  // Two members taking the last slot at once: both rows are in now, and the later one gives its slot back.
  const after = await groupPlay(group.id);
  const sent = new Set(after.submissions.filter(row => row.ride_id === ride.id && row.status !== "ditolak").map(row => row.employee_id));
  const queue = after.slots
    .filter(slot => slot.ride_id === ride.id && isLiveSlot(slot, now) && !sent.has(slot.employee_id))
    .sort((a, b) => a.claimed_at.localeCompare(b.claimed_at) || a.id.localeCompare(b.id));
  const place = queue.findIndex(slot => slot.id === mineId);
  if (mineId && place >= 0 && sent.size + place + 1 > limit) {
    await db().from("mw_wahana_slots").delete().eq("id", mineId);
    throw full();
  }
  return wahanaView(context, now);
}

/* ── Sending a ride photo ─────────────────────────────────────────────────────────────────────── */

function signature(groupId: string, rideId: string, riderId: string, key: string, size: number, expires: number): string {
  const secret = praWamSecret();
  if (!secret) throw new ServiceError(503, "Unggahan berkas belum bisa dipakai. Hubungi tim CoE.");
  return createHmac("sha256", secret).update(`mw-wahana-foto\0${groupId}\0${rideId}\0${riderId}\0${key}\0${size}\0${expires}`).digest("hex");
}

export function wahanaTokenMatches(token: string, groupId: string, rideId: string, riderId: string, key: string, size: number, now = Date.now()): boolean {
  const [expiresText, given] = token.split(".");
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires * 1000 < now || !/^[0-9a-f]{64}$/.test(given ?? "")) return false;
  try { return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(signature(groupId, rideId, riderId, key, size, expires), "hex")); } catch { return false; }
}

/** The rider's live slot on the ride, in my kelompok, without a photo sent there yet; otherwise refused. */
async function riderSlot(groupId: string, rideId: string, riderId: string, now: number): Promise<WahanaSlotRow> {
  const play = await groupPlay(groupId);
  if (play.submissions.some(row => row.ride_id === rideId && row.employee_id === riderId && row.status !== "ditolak")) {
    throw new ServiceError(409, "Foto wahana ini untuk peserta tersebut sudah terkirim.");
  }
  const slot = play.slots.find(row => row.ride_id === rideId && row.employee_id === riderId && isLiveSlot(row, now));
  if (!slot) throw slotGone();
  return slot;
}

/** Step one: where to upload the photo of `riderId` (me when left out) on a ride, and the token to keep it with. */
export async function startWahanaPhoto(context: MainWamContext, rideId: string, input: WahanaPhotoStart, now = Date.now()): Promise<{ key: string; uploadUrl: string; token: string }> {
  const group = myGroup(context);
  if (!isR2Configured()) throw noStorage();
  const ride = await readRide(rideId);
  const rider = input.riderId ?? context.viewer.id;
  await riderSlot(group.id, ride.id, rider, now);
  const key = wahanaPhotoKey(group.id, randomUUID());
  const expires = Math.floor(now / 1000) + TOKEN_SECONDS;
  return { key, uploadUrl: await presignUpload(key, "image/jpeg", input.size), token: `${expires}.${signature(group.id, ride.id, rider, key, input.size, expires)}` };
}

export type WahanaVerify = (ride: { name: string; about: string; photoRule: string }, key: string) => Promise<VerifierResult>;

/** The AI's look at a ride photo against the ride's own photo rule; any problem is a doubt (the panitia decides). */
export const verifyWahanaPhoto: WahanaVerify = async (ride, key) => {
  const doubt = (reason: string): VerifierResult => ({ putusan: "ragu", alasan: [reason] });
  try {
    const config = await loadAiPrompt("wahana_jtp1");
    if (!config.enabled) return doubt("Verifikasi AI dimatikan. Menunggu tinjauan panitia.");
    const url = await presignDownload(key, { seconds: 600 }).catch(() => null);
    if (!url) return doubt("Alamat foto belum tersedia. Menunggu tinjauan panitia.");
    const answer = await askAssistant({
      task: "wahana_jtp1",
      instructions: config.systemPrompt,
      prompt: [`Tugas: ${config.label}`, `Wahana: ${ride.name}`, ride.about ? `Tentang wahana: ${ride.about}` : "", ride.photoRule ? `Syarat foto: ${ride.photoRule}` : "", PHOTO_TEXT_IS_DATA].filter(Boolean).join("\n"),
      images: [{ data: new URL(url), mediaType: "image/jpeg" }],
      maxOutputTokens: 300,
      timeoutMs: AI_PHOTO_TIMEOUT_MS,
    });
    if (!answer.ok) return doubt("Penyedia AI belum tersedia. Menunggu tinjauan panitia.");
    return parseVerdictJson(answer.text, config.autoPassPct, config.reviewPct);
  } catch {
    return doubt("Pemeriksa otomatis belum bisa memastikan. Menunggu tinjauan panitia.");
  }
};

/** Writes the AI's verdict on the photo just kept; what the photo became (a panitia who decided meanwhile wins). */
async function judgeWahana(id: string, verdict: VerifierResult): Promise<WahanaSent["sent"]> {
  const reason = verdict.alasan.map(String).find(Boolean) ?? "";
  const next = verdict.putusan === "lolos" ? { status: "sah", review_note: `Disahkan otomatis oleh AI${typeof verdict.skor === "number" ? ` (skor ${verdict.skor})` : ""}.` } as const
    : verdict.putusan === "gagal" ? { status: "ditolak", review_note: (reason || "Foto belum sesuai dengan wahananya.").slice(0, 300) } as const
      : { status: "ditinjau", review_note: doubtNote(verdict) || null } as const;
  const { data, error } = await db().from("mw_wahana_submissions").update(next).eq("id", id).eq("status", "ditinjau").select("id");
  // Not written: the photo is kept and still waits for the panitia, or they have already decided it.
  if (error || !(data as unknown[] | null)?.length) return { status: "ditinjau", note: "" };
  return { status: next.status, note: next.status === "ditolak" ? next.review_note : "" };
}

/**
 * Step two: the upload checked, the photo kept as "ditinjau" (I am its photographer), then the AI's verdict. The rider's
 * slot is released, except when the photo is refused: then they keep it for its 45 minutes to send a better one.
 */
export async function confirmWahanaPhoto(context: MainWamContext, rideId: string, input: WahanaPhotoConfirm, now = Date.now(), verify: WahanaVerify = verifyWahanaPhoto): Promise<WahanaSent> {
  const group = myGroup(context);
  if (!isR2Configured()) throw noStorage();
  const rider = input.riderId ?? context.viewer.id;
  if (!UUID.test(rideId) || !isWahanaPhotoKeyOf(input.key, group.id) || !wahanaTokenMatches(input.token, group.id, rideId, rider, input.key, input.size, now)) throw unknownUpload();
  let slot: WahanaSlotRow, ride: RideRow;
  try {
    ride = await readRide(rideId);
    slot = await riderSlot(group.id, ride.id, rider, now);
    const kind = await verifyUpload(input.key, input.size, ["jpeg", "png", "webp", "heic"]);
    if (kind !== "jpeg") throw new ServiceError(422, "Isi berkas bukan foto JPEG. Ambil ulang fotonya.");
  } catch (error) { await discard(input.key); throw error; }

  const saved = await db().from("mw_wahana_submissions").insert({
    ride_id: rideId, group_id: group.id, employee_id: rider, photographer_id: context.viewer.id, file_key: input.key, status: "ditinjau",
  }).select("id");
  if (saved.error) { await discard(input.key); mwFail(saved.error, MIGRATION); }
  const id = (saved.data as { id: string }[] | null)?.[0]?.id ?? "";
  const about = (await readRides().catch(() => null))?.rows.find(row => row.id === rideId)?.about ?? "";
  const verdict = await verify({ name: ride.name, about, photoRule: ride.photo_rule ?? "" }, input.key).catch((): VerifierResult => ({ putusan: "ragu", alasan: [] }));
  const sent = await judgeWahana(id, verdict);
  // The ride is done for the rider: their slot is free for the next one (a failure here only waits for the 45 minutes).
  if (sent.status !== "ditolak") await db().from("mw_wahana_slots").update({ released_at: new Date(now).toISOString() }).eq("id", slot.id).is("released_at", null);
  return { ...(await wahanaView(context, now)), sent };
}

/* ── The panitia's screen ─────────────────────────────────────────────────────────────────────── */

/** Every ride with its switch, and the photos waiting for review (oldest first). Mode demo with no rides: the sample. */
export async function wahanaControlView(): Promise<WahanaControlView> {
  const rides = await readRides();
  if (!rides.rows.length && (await demoOn())) return sampleWahanaControlView();
  const base = {
    sample: false, ready: rides.migrated && isR2Configured(),
    rides: rides.rows.map(ride => ({ id: ride.id, name: ride.name, tier: tierOf(ride.tier), points: ride.points ?? 0, active: ride.active !== false, reserve: ride.is_reserve === true })),
  };
  if (!rides.migrated) return { ...base, queue: [] };

  return { ...base, queue: await photosWith("ditinjau", rides.rows) };
}

/** The approved photos, newest first, for the panitia to take one back. Read when they open that list, not with the queue: there are many. */
export async function approvedWahana(): Promise<WahanaQueueItem[]> {
  const rides = await readRides();
  return rides.migrated && rides.rows.length ? photosWith("sah", rides.rows) : [];
}

async function photosWith(status: "ditinjau" | "sah", rides: readonly RideRow[]): Promise<WahanaQueueItem[]> {
  const [photosR, groupsR, people] = await Promise.all([
    db().from("mw_wahana_submissions").select(`${SUBMISSION_COLUMNS},group_id,file_key`).eq("status", status).order("created_at", { ascending: status === "ditinjau" }).limit(status === "ditinjau" ? 200 : 1000),
    db().from("mw_groups").select("id,number,name").limit(200),
    mainWamPeople().catch(() => new Map<string, { name: string }>()),
  ]);
  const photos = must<WahanaSubmissionRow & { group_id: string; file_key: string | null }>(photosR);
  const groups = new Map(must<{ id: string; number: number; name: string }>(groupsR).map(group => [group.id, `Kelompok ${group.number} ${group.name}`]));
  const ride = new Map(rides.map(row => [row.id, row]));
  const name = (id: string | null) => (id ? people.get(id)?.name ?? "Peserta" : "");
  return Promise.all(photos.map(async row => ({
    id: row.id, rideName: ride.get(row.ride_id)?.name ?? "Wahana", points: ride.get(row.ride_id)?.points ?? 0,
    groupLabel: groups.get(row.group_id) ?? "Kelompok", riderName: name(row.employee_id), photographerName: name(row.photographer_id),
    at: row.created_at, photoUrl: await imageUrl(row.file_key, 1800), note: status === "ditinjau" ? row.review_note ?? "" : "",
  })));
}

/** A panitia's decision on a waiting photo ("sah" or "ditolak"), an approval taken back ("batal": it waits again), or a ride switched off and on. Answers the screen again. */
export async function wahanaControl(input: WahanaControlInput): Promise<WahanaControlView> {
  if (input.action === "aktif") {
    const updated = await db().from("mw_wahana_rides").update({ active: input.active }).eq("id", input.rideId).select("id");
    if (!must<{ id: string }>(updated).length) throw noRide();
    return wahanaControlView();
  }
  const undo = input.action === "batal";
  const patch = undo ? { status: "ditinjau", review_note: null } : { status: input.status, review_note: input.status === "ditolak" ? input.note?.trim() || null : null };
  const updated = await db().from("mw_wahana_submissions")
    .update(patch).eq("id", input.submissionId).eq("status", undo ? "sah" : "ditinjau").select("id");
  if (!must<{ id: string }>(updated).length) {
    const found = must<{ id: string }>(await db().from("mw_wahana_submissions").select("id").eq("id", input.submissionId).limit(1));
    throw found.length ? new ServiceError(409, undo ? "Persetujuan foto ini sudah dibatalkan." : "Foto ini sudah ditinjau panitia lain.") : new ServiceError(404, "Foto ini sudah tidak ada.");
  }
  return wahanaControlView();
}

