import "server-only";
import { photoExtension, photoMime, sniffPhoto } from "@/lib/image-signature";
import { gtsSessionOpen } from "@/lib/main-wam/gts";
import { CLUE_COUNT, cluesIn, type Closing, type StoredClue } from "@/lib/main-wam/gts-clue";
import { ServiceError } from "../../config";
import { isR2Configured, putObject, removeObjects } from "../../r2";
import { mwMissing, type DbError } from "../errors";
import { openingNow } from "../gts";
import { refuseControlWhileLocked } from "../kunci";
import { readNewColumns } from "../kolom-baru";
import { adminFail, db } from "./common";

/*
 * Admin → Game dan WLM, the part of the two games in the train that migration 202612280050 added: the extra
 * questions, the one to five clues of a colleague with their photos, and when a game opens. Everything here also
 * answers before that migration ran (game.ts holds the rest of the page).
 */

type Row = Record<string, unknown>;
type Result = { data: unknown; error: unknown };
const str = (value: unknown) => (typeof value === "string" ? value : "");
const ok = <T extends { error: unknown }>(result: T): T => { if (result.error) adminFail(result.error as DbError); return result; };

export const readSpots = () => readNewColumns(columns => db().from("mw_gts_spots").select(columns).order("name").limit(500), "id,name,category,image_key,distractors,active", "clues") as Promise<Result & { error: DbError | null }>;
export const readGames = () => readNewColumns(columns => db().from("mw_gts_sessions").select(columns).order("sort").limit(50), "id,title,sort,status,opens_at,closes_at", "auto_open_at,play_note") as Promise<Result & { error: DbError | null }>;

/** The questions besides the ones in the slots; `ready`: the migration ran. */
export async function readBank(): Promise<{ ready: boolean; extras: Row[] }> {
  const result = await db().from("mw_gts_bank").select("session_id,spot_id,hard").order("created_at").limit(1000);
  if (result.error && mwMissing(result.error as DbError)) return { ready: false, extras: [] };
  return { ready: true, extras: (ok(result).data ?? []) as Row[] };
}

const isOpen = (row: Row, now: Date) => gtsSessionOpen({ status: str(row.status), opensAt: str(row.opens_at) || null, closesAt: str(row.closes_at) || null }, now);

/** What opening a game now saves; `closing` only when it was not open yet, so that everyone is told once. */
export async function openGame(id: string, now: Date): Promise<{ values: Row; closing: Closing | null }> {
  const before = ok(await readNewColumns(columns => db().from("mw_gts_sessions").select(columns).eq("id", id).maybeSingle(), "status,opens_at,closes_at", "auto_open_at"));
  const row = before.data as Row | null;
  if (row && !isOpen(row, now)) await refuseControlWhileLocked("guess-the-spot");
  const { values, closing } = await openingNow(now, before.fresh);
  return { values, closing: row && !isOpen(row, now) ? closing : null };
}

/** The words participants read, and the time a game opens by itself. */
export async function saveWhen(input: { id: string; note: string; autoOpenAt: string | null }): Promise<void> {
  const values: Row = { play_note: input.note, auto_open_at: input.autoOpenAt };
  if (input.autoOpenAt) {
    const row = ok(await db().from("mw_gts_sessions").select("status,opens_at,closes_at").eq("id", input.id).maybeSingle()).data as Row | null;
    if (row && isOpen(row, new Date())) throw new ServiceError(409, "Game sedang dibuka. Tutup dulu, lalu atur jam buka otomatisnya.");
    // Only a game that is "belum" opens by itself: one that was tried before waits again.
    if (row && str(row.status) !== "belum") Object.assign(values, { status: "belum", opens_at: null, closes_at: null });
  }
  ok(await db().from("mw_gts_sessions").update(values).eq("id", input.id));
}

const toColumn = (clues: readonly StoredClue[]) => clues.map(clue => ({ text: clue.text, image_key: clue.key }));

async function savedClues(id: string): Promise<StoredClue[]> {
  const found = (ok(await db().from("mw_gts_spots").select("clues").eq("id", id)).data ?? []) as unknown as Row[];
  if (!found.length) throw new ServiceError(404, "Orangnya tidak ditemukan. Muat ulang halaman.");
  return cluesIn(found[0].clues);
}

/** The column for up to five clue texts, an empty line kept in its place; the photo of each clue stays with its number. */
export async function clueColumn(id: string | undefined, texts: readonly string[]) {
  const saved = id ? await savedClues(id) : [];
  return toColumn(Array.from({ length: CLUE_COUNT }, (_, index) => ({ text: texts[index] ?? "", key: saved[index]?.key ?? null })));
}

/** Every stored file of a spot: its photo and those of its clues. */
export async function spotFiles(id: string): Promise<unknown[]> {
  const found = (ok(await readNewColumns(columns => db().from("mw_gts_spots").select(columns).eq("id", id), "image_key", "clues")).data ?? []) as unknown as Row[];
  return [found[0]?.image_key, ...cluesIn(found[0]?.clues).map(clue => clue.key)];
}

/** Puts a colleague in a game: in its first empty slot, else with the extra people. Everyone in a game is drawn alike. */
export async function joinGame(sessionId: string, spotId: string): Promise<void> {
  const slots = (ok(await db().from("mw_gts_slots").select("level,spot_id").eq("session_id", sessionId).order("level").limit(20)).data ?? []) as Row[];
  if (slots.some(slot => slot.spot_id === spotId)) return;
  const free = slots.find(slot => !slot.spot_id);
  if (free) ok(await db().from("mw_gts_slots").update({ spot_id: spotId }).eq("session_id", sessionId).eq("level", free.level as number));
  else ok(await db().from("mw_gts_bank").upsert({ session_id: sessionId, spot_id: spotId, hard: false }, { onConflict: "session_id,spot_id" }));
}

/** The slots a colleague holds; the filled ones say how many people everyone guesses, so they are handed on before a delete. */
export async function heldSlots(spotId: string): Promise<Row[]> {
  const spot = ((ok(await db().from("mw_gts_spots").select("category").eq("id", spotId)).data ?? []) as Row[])[0];
  if (spot?.category !== "teman") return [];
  return (ok(await db().from("mw_gts_slots").select("session_id,level").eq("spot_id", spotId)).data ?? []) as Row[];
}

/** Gives each of these slots, now empty, to the first extra colleague of that game who still plays. */
export async function handOn(slots: Row[]): Promise<void> {
  for (const slot of slots) {
    const extras = (await readBank()).extras.filter(item => item.session_id === slot.session_id).map(item => str(item.spot_id));
    if (!extras.length) continue;
    const playing = new Set(((ok(await db().from("mw_gts_spots").select("id").in("id", extras).eq("active", true).eq("category", "teman")).data ?? []) as Row[]).map(row => str(row.id)));
    const next = extras.find(id => playing.has(id));
    if (!next) continue;
    ok(await db().from("mw_gts_slots").update({ spot_id: next }).eq("session_id", str(slot.session_id)).eq("level", slot.level as number));
    ok(await db().from("mw_gts_bank").delete().eq("session_id", str(slot.session_id)).eq("spot_id", next));
  }
}

async function forget(key: string | null | undefined): Promise<void> {
  if (!key || key.startsWith("/") || /^https:/.test(key) || !isR2Configured()) return;
  try { await removeObjects([key]); } catch { /* a stray file is harmless */ }
}

/** Puts a photo on one clue, or takes it off; the old file goes. */
export async function saveCluePhoto(id: string, clue: number, key: string | null): Promise<void> {
  const saved = await savedClues(id);
  const next = Array.from({ length: CLUE_COUNT }, (_, index) => (index === clue - 1 ? { text: saved[index]?.text ?? "", key } : saved[index] ?? { text: "", key: null }));
  ok(await db().from("mw_gts_spots").update({ clues: toColumn(next) }).eq("id", id));
  await forget(saved[clue - 1]?.key);
}

export const CLUE_PHOTO_MAX_BYTES = 6 * 1024 * 1024;

/** The photo of one clue (JPG, PNG or WebP), stored privately. */
export async function setCluePhoto(id: string, clue: number, bytes: Uint8Array): Promise<void> {
  if (!isR2Configured()) throw new ServiceError(503, "Penyimpanan foto belum disiapkan. Hubungi tim CoE.");
  if (!bytes.length || bytes.length > CLUE_PHOTO_MAX_BYTES) throw new ServiceError(422, "Foto maksimal 6 MB.");
  const photo = sniffPhoto(bytes);
  if (photo === "heic") throw new ServiceError(422, "Foto HEIC belum bisa dipakai di sini. Simpan sebagai JPG lalu unggah lagi.");
  if (!photo) throw new ServiceError(422, "Berkas ini bukan foto JPG, PNG, atau WebP.");
  const key = `main-wam/game/clue/${id}-${clue}-${Date.now()}.${photoExtension[photo]}`;
  await putObject(key, bytes, photoMime[photo]);
  try { await saveCluePhoto(id, clue, key); } catch (cause) { await forget(key); throw cause; }
}
