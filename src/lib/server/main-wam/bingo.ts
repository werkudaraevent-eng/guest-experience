import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import {
  BINGO_DEFAULT_REASONS, BINGO_DEFAULT_SETTINGS, BINGO_MIGRATION, BINGO_SCHEDULE, bingoClosed, bingoFull, bingoPhotoKey, bingoSubmitBlock, bingoTeams, cellStateOf, isBingoPhotoKeyOf,
  type BingoBoard, type BingoBoardCell, type BingoCategory, type BingoPhotoConfirm, type BingoPhotoStart, type BingoReview,
  type BingoReviewInput, type BingoReviewItem, type BingoSubmissionStatus, type BingoTeam,
} from "@/lib/main-wam/bingo";
import type { VerifierResult } from "@/lib/main-wam/misi/verify";
import { SAMPLE_BINGO_CELLS } from "@/lib/main-wam/sample-v2";
import { triesGame } from "@/lib/main-wam/latihan";
import { praWamSecret } from "@/lib/pra-wam/session-token";
import { dayClock } from "@/lib/main-wam/panitia/format";
import { wibClock } from "@/lib/main-wam/layar";
import { mainWamApi } from "@/lib/routes";
import { askAssistant } from "../ai/assistant";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { isR2Configured, presignDownload, presignUpload, removeObjects, verifyUpload } from "../r2";
import { createPrivilegedClient } from "../supabase/admin";
import { bingoHours } from "./bingo-jam";
import { noteBingoFinished } from "./bingo-selesai";
import { demoOn } from "./demo";
import { mwMissing, mwWaiting, type DbError } from "./errors";
import { readNewColumns } from "./kolom-baru";
import type { MainWamContext } from "./gate";
import { loadAiPrompt, parseVerdictJson } from "./misi/ai-verifier";
import { listGroupsReal } from "./read";

/*
 * Night Bingo on the server (rules in src/lib/main-wam/bingo.ts, tables from migration 202612190003).
 *   - A member of a saved kelompok sends one photo for a square in two steps, as the team photo: the server names
 *     a fresh key under main-wam/bingo/<kelompok>/<square>/ and signs its size (HMAC, 15 minutes), the browser
 *     puts the JPEG into private storage, the server checks its first bytes and saves a row "ditinjau" with the
 *     next `attempt`. A square that is sah or waiting takes no photo; at max_retries photos it takes no more.
 *   - Then the AI (Super admin Asisten AI, prompt "night_bingo" from Admin WAM Verifikasi AI) reads the photo
 *     with the Bingo thresholds (mw_bingo_settings ai_auto_pass_pct, ai_review_pct): at or above the pass
 *     score the row becomes sah, below the review score ulangi with the AI's reason, in between it waits for
 *     the panitia. No provider, the prompt switched off, or any failure: it waits. The AI's write only
 *     touches a row still "ditinjau", so a panitia who was faster wins.
 *   - The panitia (kelola) approves (sah), asks for another photo with a quick reason (ulangi), or takes an
 *     approval back (ditinjau). Each write is guarded on the status it expects (409 when someone else was faster).
 *   - It opens and closes by itself with its session in the rundown: no new photo is signed outside it, except in
 *     mode uji. The panitia and Admin can close it sooner or open it again (bingo-buka.ts). A photo signed before it may still arrive, and the panitia still decide on what waits.
 *   - The square that fills a board tells the panitia and the kelompok (bingo-selesai.ts).
 *   - The Klasemen (klasemen.ts) counts a square's points once per kelompok when one of its photos is sah.
 * Before the migration the board reads "menunggu" and every writer answers 503. Mode demo with no squares saved
 * shows the sample board, where nothing is sent.
 */

const db = () => createPrivilegedClient();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_SECONDS = 15 * 60;
const CATEGORIES: readonly BingoCategory[] = ["Rides", "Arcade", "Landmark", "Chill"];

type CellRow = { id: string; row_idx: number; col_idx: number; category: string; title: string; description: string | null; points: number; place_name?: string | null; about?: string | null; image_key?: string | null };
type SubRow = { id: string; cell_id: string; group_id: string; file_key: string | null; status: string; attempt: number | null; review_note: string | null; reviewed_at?: string | null; created_at: string | null };
export type BingoSettings = { aiPass: number; aiReview: number; maxRetries: number; reasons: string[] };

const CELL_COLUMNS = "id,row_idx,col_idx,category,title,description,points";
/** Migration 202612280090: where a mission is played, with its photo. */
const PLACE_COLUMNS = "place_name,about,image_key";
const SUB_COLUMNS = "id,cell_id,group_id,file_key,status,attempt,review_note,reviewed_at,created_at";

const waiting = () => mwWaiting(BINGO_MIGRATION);
const notMember = () => new ServiceError(403, "Hanya anggota kelompok yang bisa mengirim foto Bingo.");
const noStorage = () => new ServiceError(503, "Penyimpanan foto belum disiapkan. Hubungi admin WAM.");
const unknownUpload = () => new ServiceError(403, "Unggahan tidak dikenali. Ulangi dari awal.");
const noCell = () => new ServiceError(404, "Kotak Bingo tidak ditemukan. Muat ulang halaman.");
const noSubmission = () => new ServiceError(404, "Foto ini sudah tidak ada. Muat ulang halaman.");

function fail(error: DbError): never {
  if (mwMissing(error)) throw waiting();
  return databaseError({ message: error.message ?? "", code: error.code });
}

const discard = (key: string | null | undefined) => (key && isR2Configured() ? removeObjects([key]).catch(() => undefined) : Promise.resolve());

const cellOf = (row: CellRow): BingoBoardCell => ({
  id: row.id, row: Number(row.row_idx), col: Number(row.col_idx),
  category: (CATEGORIES.includes(row.category as BingoCategory) ? row.category : "Chill") as BingoCategory,
  title: row.title, ...(row.description ? { description: row.description } : {}), points: Number(row.points ?? 0), status: "kosong",
});

/* ── Reading ──────────────────────────────────────────────────────────────────────────────────── */

async function readCells(): Promise<{ migrated: boolean; cells: CellRow[] }> {
  try {
    const { data, error } = await readNewColumns(columns => db().from("mw_bingo_cells").select(columns).order("row_idx").order("col_idx").limit(16), CELL_COLUMNS, PLACE_COLUMNS);
    if (error) { if (mwMissing(error)) return { migrated: false, cells: [] }; fail(error); }
    return { migrated: true, cells: (data ?? []) as unknown as CellRow[] };
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    return { migrated: false, cells: [] };
  }
}

const clampPct = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : fallback);

/** mw_bingo_settings id 1, or the defaults (never an error). */
export async function bingoSettings(): Promise<BingoSettings> {
  const fallback: BingoSettings = { ...BINGO_DEFAULT_SETTINGS, reasons: [...BINGO_DEFAULT_REASONS] };
  try {
    const { data, error } = await db().from("mw_bingo_settings").select("ai_auto_pass_pct,ai_review_pct,max_retries,quick_reject_reasons").eq("id", 1).maybeSingle();
    if (error || !data) return fallback;
    const row = data as { ai_auto_pass_pct?: number; ai_review_pct?: number; max_retries?: number; quick_reject_reasons?: unknown };
    const reasons = Array.isArray(row.quick_reject_reasons)
      ? row.quick_reject_reasons.map(reason => (typeof reason === "string" ? reason : typeof reason === "object" && reason && "label" in reason ? String((reason as { label: unknown }).label) : "")).map(reason => reason.trim()).filter(Boolean).slice(0, 12)
      : [];
    const maxRetries = typeof row.max_retries === "number" && row.max_retries >= 1 ? Math.floor(row.max_retries) : fallback.maxRetries;
    return { aiPass: clampPct(row.ai_auto_pass_pct, fallback.aiPass), aiReview: clampPct(row.ai_review_pct, fallback.aiReview), maxRetries, reasons: reasons.length ? reasons : fallback.reasons };
  } catch { return fallback; }
}

/** The squares' places, with a short-lived address for each photo (the photos are in private storage). */
async function placesOf(rows: readonly CellRow[]): Promise<Map<string, NonNullable<BingoBoardCell["place"]>>> {
  const found = await Promise.all(rows.filter(row => row.place_name).map(async row => {
    const key = row.image_key;
    const imageUrl = !key || !isR2Configured() ? null : await presignDownload(key, { seconds: 3600 }).catch(() => null);
    return [row.id, { name: row.place_name!, about: row.about ?? "", imageUrl }] as const;
  }));
  return new Map(found);
}
const withPlaces = (cells: BingoBoardCell[], places: Awaited<ReturnType<typeof placesOf>>) =>
  cells.map(cell => { const place = places.get(cell.id); return place ? { ...cell, place } : cell; });

/** One kelompok's photos (all squares, or one square). */
async function groupSubmissions(groupId: string, cellId?: string): Promise<SubRow[]> {
  let query = db().from("mw_bingo_submissions").select(SUB_COLUMNS).eq("group_id", groupId);
  if (cellId) query = query.eq("cell_id", cellId);
  const { data, error } = await query.order("attempt", { ascending: false }).limit(cellId ? 50 : 1000);
  if (error) fail(error);
  return (data ?? []) as SubRow[];
}

/** The squares with this kelompok's state on each. */
export function boardCells(cells: readonly CellRow[], subs: readonly SubRow[], maxRetries: number): BingoBoardCell[] {
  const byCell = new Map<string, SubRow[]>();
  for (const sub of subs) byCell.set(sub.cell_id, [...(byCell.get(sub.cell_id) ?? []), sub]);
  return cells.map(row => ({ ...cellOf(row), ...cellStateOf(byCell.get(row.id) ?? []), maxAttempts: maxRetries }));
}

export function demoBoard(context: Pick<MainWamContext, "viewer">, maxRetries: number): BingoBoard {
  const group = context.viewer.group;
  return {
    mode: "demo", group: group ? { id: group.id, number: group.number, name: group.name } : { id: "demo", number: 1, name: "OPUS" },
    cells: SAMPLE_BINGO_CELLS.map(cell => ({ ...cell, maxAttempts: cell.maxAttempts ?? maxRetries, attempts: cell.attempts ?? (cell.status === "kosong" ? 0 : 1) })),
    maxRetries, canSubmit: true, hours: { startsAt: BINGO_SCHEDULE.start, endsAt: BINGO_SCHEDULE.end },
  };
}

/** The viewer's kelompok board. A saved kelompok's member may send; anyone else reads the squares only. */
export async function bingoBoard(context: MainWamContext): Promise<BingoBoard> {
  const [{ migrated, cells }, settings, hours] = await Promise.all([readCells(), bingoSettings(), bingoHours()]);
  const group = context.viewer.group;
  const realGroup = group && UUID.test(group.id) ? { id: group.id, number: group.number, name: group.name } : null;
  if (!cells.length || (!realGroup && group)) {
    if (await demoOn()) return { ...demoBoard(context, settings.maxRetries), hours };
  }
  if (!cells.length) return { mode: migrated ? "kosong" : "menunggu", group: realGroup, cells: [], maxRetries: settings.maxRetries, canSubmit: false, hours };
  if (!realGroup) return { mode: "nyata", group: null, cells: withPlaces(boardCells(cells, [], settings.maxRetries), await placesOf(cells)), maxRetries: settings.maxRetries, canSubmit: false, hours };
  const [subs, places] = await Promise.all([groupSubmissions(realGroup.id).catch(() => [] as SubRow[]), placesOf(cells)]);
  return { mode: "nyata", group: realGroup, cells: withPlaces(boardCells(cells, subs, settings.maxRetries), places), maxRetries: settings.maxRetries, canSubmit: isR2Configured(), hours, trial: isTrial(context) };
}

const isTrial = (context: MainWamContext) => triesGame(context, "night-bingo");

/** After a square turned sah: when it was the kelompok's last one, everyone concerned hears it. Never in the way of the approval. */
async function tellWhenFull(groupId: string, now: number): Promise<void> {
  try {
    const [{ cells }, subs] = await Promise.all([readCells(), groupSubmissions(groupId)]);
    if (bingoFull(boardCells(cells, subs, 1))) await noteBingoFinished(groupId, cells.length, now);
  } catch { /* the board and the panitia's screen show it anyway */ }
}

/* ── Upload token ─────────────────────────────────────────────────────────────────────────────── */

function signature(groupId: string, cellId: string, key: string, size: number, expires: number): string {
  const secret = praWamSecret();
  if (!secret) throw new ServiceError(503, "Unggahan berkas belum bisa dipakai. Hubungi tim CoE.");
  return createHmac("sha256", secret).update(`mw-bingo-foto\0${groupId}\0${cellId}\0${key}\0${size}\0${expires}`).digest("hex");
}

export function bingoTokenMatches(token: string, groupId: string, cellId: string, key: string, size: number, now = Date.now()): boolean {
  const [expiresText, given] = token.split(".");
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires * 1000 < now || !/^[0-9a-f]{64}$/.test(given ?? "")) return false;
  try { return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(signature(groupId, cellId, key, size, expires), "hex")); } catch { return false; }
}

/* ── A member sends a photo ───────────────────────────────────────────────────────────────────── */

function myGroupId(context: MainWamContext): string {
  const id = context.viewer.group?.id;
  if (!id || !UUID.test(id)) throw notMember();
  return id;
}

/** The square, the kelompok's photos for it, its state and the settings; 404 for an unknown square. */
async function squareFor(groupId: string, cellId: string) {
  const { data, error } = await db().from("mw_bingo_cells").select(CELL_COLUMNS).eq("id", cellId).maybeSingle();
  if (error) fail(error);
  if (!data) throw noCell();
  const [subs, settings] = await Promise.all([groupSubmissions(groupId, cellId), bingoSettings()]);
  const cell = { ...cellOf(data as CellRow), ...cellStateOf(subs), maxAttempts: settings.maxRetries };
  return { cell, settings };
}

function refuseIfBlocked(cell: BingoBoardCell, maxRetries: number): void {
  const block = bingoSubmitBlock(cell, maxRetries);
  if (block === "sah") throw new ServiceError(409, "Kotak ini sudah sah untuk kelompokmu.");
  if (block === "ditinjau") throw new ServiceError(409, "Foto kotak ini sedang diperiksa. Tunggu hasilnya dulu.");
  if (block === "habis") throw new ServiceError(409, `Batas ${maxRetries} percobaan untuk kotak ini sudah habis. Hubungi panitia.`);
}

/** Step one: where to put the photo, and the token to send it with. */
export async function startBingoPhoto(context: MainWamContext, input: BingoPhotoStart, now = Date.now()): Promise<{ key: string; uploadUrl: string; token: string }> {
  const groupId = myGroupId(context);
  if (!isR2Configured()) throw noStorage();
  const [{ cell, settings }, hours] = await Promise.all([squareFor(groupId, input.cellId), bingoHours(now)]);
  const shut = bingoClosed(hours, isTrial(context), now);
  if (shut === "belum") throw new ServiceError(409, `Game BNS belum dibuka. Mulai ${dayClock(hours.startsAt, new Date(now))}.`);
  if (shut) throw new ServiceError(409, `Game BNS sudah ditutup pukul ${wibClock(hours.gate?.at ?? hours.endsAt)}.`);
  refuseIfBlocked(cell, settings.maxRetries);
  const key = bingoPhotoKey(groupId, input.cellId, randomUUID());
  const expires = Math.floor(now / 1000) + TOKEN_SECONDS;
  return { key, uploadUrl: await presignUpload(key, "image/jpeg", input.size), token: `${expires}.${signature(groupId, input.cellId, key, input.size, expires)}` };
}

export type BingoVerify = (cell: BingoBoardCell, key: string, settings: BingoSettings) => Promise<VerifierResult>;

/** The AI's look at a Bingo photo, with the Bingo thresholds; any problem is a doubt (the panitia decides). */
export const verifyBingoPhoto: BingoVerify = async (cell, key, settings) => {
  const doubt = (reason: string): VerifierResult => ({ putusan: "ragu", alasan: [reason] });
  try {
    const config = await loadAiPrompt("night_bingo");
    if (!config.enabled) return doubt("Verifikasi AI dimatikan. Menunggu tinjauan panitia.");
    const url = await presignDownload(key, { seconds: 600 }).catch(() => null);
    if (!url) return doubt("Alamat foto belum tersedia. Menunggu tinjauan panitia.");
    const answer = await askAssistant({
      task: "night_bingo",
      instructions: config.systemPrompt,
      prompt: [`Tugas: ${config.label}`, `Kategori: ${cell.category}`, `Judul kotak: ${cell.title}`, cell.description ? `Instruksi: ${cell.description}` : ""].filter(Boolean).join("\n"),
      images: [{ data: new URL(url), mediaType: "image/jpeg" }],
      maxOutputTokens: 300,
      timeoutMs: 25_000,
    });
    if (!answer.ok) return doubt("Penyedia AI belum tersedia. Menunggu tinjauan panitia.");
    return parseVerdictJson(answer.text, settings.aiPass, settings.aiReview);
  } catch {
    return doubt("Pemeriksa otomatis belum bisa memastikan. Menunggu tinjauan panitia.");
  }
};

/**
 * Step two: the upload checked, saved as the next attempt ("ditinjau"), then the AI's verdict written on it.
 * A second member saving the same attempt at once loses on the unique (group, square, attempt) index (409).
 */
export async function confirmBingoPhoto(context: MainWamContext, input: BingoPhotoConfirm, now = Date.now(), verify: BingoVerify = verifyBingoPhoto): Promise<{ cell: BingoBoardCell; status: BingoSubmissionStatus }> {
  const groupId = myGroupId(context);
  if (!isR2Configured()) throw noStorage();
  if (!isBingoPhotoKeyOf(input.key, groupId, input.cellId) || !bingoTokenMatches(input.token, groupId, input.cellId, input.key, input.size, now)) throw unknownUpload();
  try {
    const kind = await verifyUpload(input.key, input.size, ["jpeg", "png", "webp", "heic"]);
    if (kind !== "jpeg") throw new ServiceError(422, "Isi berkas bukan foto JPEG. Ambil ulang fotonya.");
  } catch (error) { await discard(input.key); throw error; }

  let square: Awaited<ReturnType<typeof squareFor>>;
  try {
    square = await squareFor(groupId, input.cellId);
    refuseIfBlocked(square.cell, square.settings.maxRetries);
  } catch (error) { await discard(input.key); throw error; }
  const { cell, settings } = square;
  const attempt = (cell.attempts ?? 0) + 1;

  const { data, error } = await db().from("mw_bingo_submissions")
    .insert({ cell_id: input.cellId, group_id: groupId, employee_id: context.viewer.id, file_key: input.key, status: "ditinjau", attempt })
    .select("id").single();
  if (error) {
    await discard(input.key);
    if (error.code === "23505") throw new ServiceError(409, "Anggota kelompokmu baru saja mengirim foto untuk kotak ini. Muat ulang halaman.");
    fail(error);
  }
  const id = (data as { id: string }).id;

  const verdict = await verify(cell, input.key, settings).catch((): VerifierResult => ({ putusan: "ragu", alasan: [] }));
  const reason = verdict.alasan.map(String).find(Boolean) ?? "";
  const at = new Date(now).toISOString();
  let status: BingoSubmissionStatus = "ditinjau";
  let patch: Record<string, unknown> | null = null;
  if (verdict.putusan === "lolos") { status = "sah"; patch = { status, reviewed_at: at, review_note: `Disahkan otomatis oleh AI${typeof verdict.skor === "number" ? ` (skor ${verdict.skor})` : ""}.` }; }
  else if (verdict.putusan === "gagal") { status = "ulangi"; patch = { status, reviewed_at: at, review_note: reason || "Foto belum sesuai misi. Silakan kirim ulang." }; }
  else if (reason) patch = { review_note: `AI ragu: ${verdict.alasan.slice(0, 3).join(" ")}`.slice(0, 500) };
  if (patch) {
    const { data: written, error: writeError } = await db().from("mw_bingo_submissions").update(patch).eq("id", id).eq("status", "ditinjau").select("id");
    // The row was saved; a failed or lost AI write leaves it waiting for the panitia.
    if (writeError || !Array.isArray(written) || !written.length) status = "ditinjau";
  }
  if (status === "sah") await tellWhenFull(groupId, now);
  const note = status === "ulangi" ? (patch?.review_note as string) : undefined;
  return { cell: { ...cell, status, attempts: attempt, ...(note ? { note } : { note: undefined }) }, status };
}

/* ── Panitia ──────────────────────────────────────────────────────────────────────────────────── */

const SAMPLE_REVIEW: BingoReviewItem[] = [
  { id: "nb-1", group: "OPUS", groupNumber: 1, cell: "Balap mobil dua orang", category: "Arcade", points: 125, status: "tinjau", attempt: 1, note: null, photoUrl: null, at: "2027-01-06T12:40:00Z" },
  { id: "nb-2", group: "HAIKU", groupNumber: 2, cell: "Lampion taman utama", category: "Landmark", points: 100, status: "tinjau", attempt: 1, note: null, photoUrl: null, at: "2027-01-06T12:42:00Z" },
  { id: "nb-3", group: "CARBON", groupNumber: 3, cell: "Bianglala berputar", category: "Rides", points: 150, status: "sah", attempt: 1, note: null, photoUrl: null, at: "2027-01-06T12:35:00Z" },
];

const SAMPLE_TEAMS: BingoTeam[] = ([["OPUS", 9], ["HAIKU", 7], ["CARBON", 5], ["NEON", 9], ["ASTRA", 6], ["LUNA", 6]] as const)
  .map(([name, done], i) => ({ number: i + 1, name, done, total: 9, finishedAt: done === 9 ? `2027-01-06T1${1 + (i % 2)}:4${i}:00Z` : null }));

/** The panitia's queue (waiting first, oldest first) and the approved photos, with the TV numbers. */
export async function bingoReview(): Promise<BingoReview> {
  const [{ migrated, cells }, settings, groupsRead, hours] = await Promise.all([readCells(), bingoSettings(), listGroupsReal().catch(() => ({ data: [] as { id: string; number: number; name: string }[], migrated: false })), bingoHours()]);
  const groups = groupsRead.data;
  if (!cells.length && (await demoOn())) return { mode: "demo", hours, items: SAMPLE_REVIEW, reasons: settings.reasons, sahCells: 42, groups: 6, teams: SAMPLE_TEAMS };
  if (!migrated) return { mode: "menunggu", hours, items: [], reasons: settings.reasons, sahCells: 0, groups: groups.length };
  const { data, error } = await db().from("mw_bingo_submissions").select(SUB_COLUMNS).in("status", ["ditinjau", "sah"]).order("created_at", { ascending: true }).limit(2000);
  if (error) { if (mwMissing(error)) return { mode: "menunggu", hours, items: [], reasons: settings.reasons, sahCells: 0, groups: groups.length }; fail(error); }
  const rows = (data ?? []) as SubRow[];
  const cellById = new Map(cells.map(row => [row.id, cellOf(row)]));
  const groupById = new Map(groups.map(group => [group.id, group]));
  const items: BingoReviewItem[] = rows.map(row => {
    const cell = cellById.get(row.cell_id);
    const group = groupById.get(row.group_id);
    return {
      id: row.id, group: group?.name ?? "Kelompok", groupNumber: group?.number ?? 0,
      cell: cell?.title ?? "Kotak Bingo", category: cell?.category ?? "Chill", points: cell?.points ?? 0,
      status: row.status === "sah" ? "sah" : "tinjau", attempt: Number(row.attempt ?? 1),
      note: row.status === "ditinjau" ? row.review_note ?? null : null,
      photoUrl: row.file_key ? mainWamApi.bingoReviewPhoto(row.id) : null, at: row.created_at ?? "",
    };
  });
  const sahCells = new Set(rows.filter(row => row.status === "sah").map(row => `${row.group_id}|${row.cell_id}`)).size;
  return { mode: "nyata", hours, items, reasons: settings.reasons, sahCells, groups: groups.length, teams: bingoTeams(cells, groups, rows) };
}

/** A panitia's decision on one photo; guarded on the status it expects (409 when someone else was faster). */
export async function reviewBingoSubmission(context: MainWamContext, id: string, input: BingoReviewInput, now = Date.now()): Promise<{ id: string; status: BingoSubmissionStatus }> {
  if (!UUID.test(id)) throw noSubmission();
  const { data, error } = await db().from("mw_bingo_submissions").select("id,status,group_id").eq("id", id).maybeSingle();
  if (error) fail(error);
  if (!data) throw noSubmission();
  const { status: current, group_id: groupId } = data as { status: string; group_id: string };
  const at = new Date(now).toISOString();
  let expected: BingoSubmissionStatus, patch: Record<string, unknown>, status: BingoSubmissionStatus;
  if (input.action === "batal") {
    if (current !== "sah") throw new ServiceError(409, "Foto ini belum disahkan.");
    expected = "sah"; status = "ditinjau"; patch = { status, reviewed_by: null, reviewed_at: null };
  } else {
    if (current !== "ditinjau") throw new ServiceError(409, "Foto ini sudah ditinjau. Muat ulang halaman.");
    expected = "ditinjau"; status = input.action;
    patch = input.action === "sah"
      ? { status, reviewed_by: context.viewer.id, reviewed_at: at, review_note: null }
      : { status, reviewed_by: context.viewer.id, reviewed_at: at, review_note: input.reason ?? "" };
  }
  const { data: written, error: writeError } = await db().from("mw_bingo_submissions").update(patch).eq("id", id).eq("status", expected).select("id");
  if (writeError) fail(writeError);
  if (!Array.isArray(written) || !written.length) throw new ServiceError(409, "Foto ini baru saja ditinjau panitia lain. Muat ulang halaman.");
  if (status === "sah") await tellWhenFull(groupId, now);
  return { id, status };
}

/** A short-lived address of a submission's photo, for the panitia. */
export async function bingoPhotoAddress(id: string): Promise<string | null> {
  if (!UUID.test(id) || !isR2Configured()) return null;
  const { data, error } = await db().from("mw_bingo_submissions").select("file_key").eq("id", id).maybeSingle();
  if (error || !data) return null;
  const key = (data as { file_key: string | null }).file_key;
  if (!key) return null;
  return presignDownload(key, { seconds: 300 }).catch(() => null);
}
