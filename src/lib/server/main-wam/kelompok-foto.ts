import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { idKelompokFoto } from "@/lib/main-wam/i18n/id/kelompok-foto";
import {
  canChange, changesLeft, isTeamPhotoKeyOf, TEAM_PHOTO_MIGRATION, teamPhotoKey, teamPhotoVersion,
  type TeamPhotoConfirm, type TeamPhotoStart, type TeamPhotoView,
} from "@/lib/main-wam/kelompok-foto";
import { praWamSecret } from "@/lib/pra-wam/session-token";
import { mainWamAdminApi, mainWamApi } from "@/lib/routes";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { isR2Configured, presignDownload, presignUpload, removeObjects, verifyUpload } from "../r2";
import { createPrivilegedClient } from "../supabase/admin";
import { mwMissing, mwWaiting, type DbError } from "./errors";
import type { MainWamContext } from "./gate";

/*
 * Foto kelompok (migration 202612240001; rules in src/lib/main-wam/kelompok-foto.ts). Like the checklist photos:
 * the server names a fresh key under main-wam/kelompok/<group id>/ and signs its size (HMAC, 15 minutes), the
 * browser puts the JPEG into private storage, the server checks its first bytes. A member's upload then counts:
 * the write is a compare-and-set on photo_changes (`where photo_changes = n`, n < 2), so two members saving at
 * once never make a third change. The admin sets a photo without counting, resets the count, or removes the photo.
 * Before the migration every reader answers "no photo, not ready" and every writer 503 (menunggu pembaruan sistem).
 * A replaced or removed file is deleted from storage; a failed delete is left (the key is never reused).
 */

const db = () => createPrivilegedClient();
const COLUMNS = "id,photo_key,photo_changes,photo_updated_at";
type Row = { id: string; photo_key: string | null; photo_changes: number | null; photo_updated_at: string | null };
export type TeamPhotoRecord = { groupId: string; key: string | null; changes: number; updatedAt: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_SECONDS = 15 * 60;

const limitReached = () => new ServiceError(409, idKelompokFoto["srv.kelompokFoto.limit"]);
const notMember = () => new ServiceError(403, idKelompokFoto["srv.kelompokFoto.notMember"]);
const noStorage = () => new ServiceError(503, idKelompokFoto["srv.kelompokFoto.storage"]);
const unknownUpload = () => new ServiceError(403, "Unggahan tidak dikenali. Ulangi dari awal.");
const notFoundGroup = () => new ServiceError(404, "Kelompok tidak ditemukan. Muat ulang halaman.");
const waiting = () => mwWaiting(TEAM_PHOTO_MIGRATION);

const recordOf = (row: Row): TeamPhotoRecord => ({ groupId: row.id, key: row.photo_key ?? null, changes: Math.max(0, Number(row.photo_changes ?? 0)), updatedAt: row.photo_updated_at ?? null });

function fail(error: DbError): never {
  if (mwMissing(error)) throw waiting();
  return databaseError({ message: error.message ?? "", code: error.code });
}

/* ── Reading ──────────────────────────────────────────────────────────────────────────────────── */

/** One kelompok's photo record; `migrated: false` before the migration (or without a database), never an error. */
export async function teamPhotoRecord(groupId: string): Promise<{ migrated: boolean; record: TeamPhotoRecord | null }> {
  // Not a saved kelompok (Mode demo's sample): nothing to read, nothing to upload.
  if (!UUID.test(groupId)) return { migrated: false, record: null };
  try {
    const { data, error } = await db().from("mw_groups").select(COLUMNS).eq("id", groupId).maybeSingle();
    if (error) { if (mwMissing(error)) return { migrated: false, record: null }; return { migrated: true, record: null }; }
    return { migrated: true, record: data ? recordOf(data as unknown as Row) : null };
  } catch { return { migrated: false, record: null }; }
}

/** Every kelompok's photo record (Admin), by group id; null before the migration. */
export async function teamPhotoRecords(): Promise<Map<string, TeamPhotoRecord> | null> {
  try {
    const { data, error } = await db().from("mw_groups").select(COLUMNS).limit(200);
    if (error) return null;
    return new Map(((data ?? []) as unknown as Row[]).map(row => [row.id, recordOf(row)]));
  } catch { return null; }
}

/** What a screen shows, with the app address it opens the photo through (participant or admin). */
export function teamPhotoView(groupId: string, record: TeamPhotoRecord | null, migrated: boolean, address: (groupId: string, version: string) => string = mainWamApi.teamPhoto): TeamPhotoView {
  const changes = record?.changes ?? 0;
  return {
    url: record?.key ? address(groupId, teamPhotoVersion(record.updatedAt)) : null,
    changes, left: changesLeft(changes), ready: migrated && isR2Configured(),
  };
}

/** Kelompokku: my kelompok's photo. Fails soft: no photo and not ready. */
export async function myTeamPhoto(groupId: string): Promise<TeamPhotoView> {
  const { migrated, record } = await teamPhotoRecord(groupId);
  return teamPhotoView(groupId, record, migrated);
}

/** Admin's Kelompok page: every kelompok's photo; null before the migration. */
export async function adminTeamPhotos(): Promise<Record<string, TeamPhotoView> | null> {
  const records = await teamPhotoRecords();
  if (!records) return null;
  return Object.fromEntries([...records].map(([id, record]) => [id, teamPhotoView(id, record, true, mainWamAdminApi.groupPhoto)]));
}

/** A short-lived storage address of a kelompok's photo (5 minutes), or null without one. */
export async function teamPhotoAddress(groupId: string): Promise<string | null> {
  const { record } = await teamPhotoRecord(groupId);
  if (!record?.key || !isR2Configured()) return null;
  return presignDownload(record.key, { seconds: 300 }).catch(() => { throw new ServiceError(503, "Foto belum dapat dibuka. Coba lagi sebentar."); });
}

/* ── Upload token ─────────────────────────────────────────────────────────────────────────────── */

function signature(groupId: string, key: string, size: number, expires: number): string {
  const secret = praWamSecret();
  if (!secret) throw new ServiceError(503, "Unggahan berkas belum bisa dipakai. Hubungi tim CoE.");
  return createHmac("sha256", secret).update(`mw-kelompok-foto\0${groupId}\0${key}\0${size}\0${expires}`).digest("hex");
}

export function teamPhotoTokenMatches(token: string, groupId: string, key: string, size: number, now = Date.now()): boolean {
  const [expiresText, given] = token.split(".");
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires * 1000 < now || !/^[0-9a-f]{64}$/.test(given ?? "")) return false;
  try { return timingSafeEqual(Buffer.from(given, "hex"), Buffer.from(signature(groupId, key, size, expires), "hex")); } catch { return false; }
}

async function uploadAddress(groupId: string, input: TeamPhotoStart, now: number): Promise<{ key: string; uploadUrl: string; token: string }> {
  const key = teamPhotoKey(groupId, randomUUID());
  const expires = Math.floor(now / 1000) + TOKEN_SECONDS;
  return { key, uploadUrl: await presignUpload(key, "image/jpeg", input.size), token: `${expires}.${signature(groupId, key, input.size, expires)}` };
}

/** The upload is the one agreed for this kelompok, is there with its size, and is a JPEG; otherwise refused (and deleted). */
async function checkUpload(groupId: string, input: TeamPhotoConfirm, now: number): Promise<void> {
  if (!isTeamPhotoKeyOf(input.key, groupId) || !teamPhotoTokenMatches(input.token, groupId, input.key, input.size, now)) throw unknownUpload();
  try {
    const kind = await verifyUpload(input.key, input.size, ["jpeg", "png", "webp", "heic"]);
    if (kind !== "jpeg") throw new ServiceError(422, idKelompokFoto["srv.kelompokFoto.notJpeg"]);
  } catch (error) { await discard(input.key); throw error; }
}

const discard = (key: string | null | undefined) => (key && isR2Configured() ? removeObjects([key]).catch(() => undefined) : Promise.resolve());

/* ── A member ─────────────────────────────────────────────────────────────────────────────────── */

/** My kelompok, or 403: only a member of a published kelompok changes its photo. */
function myGroupId(context: MainWamContext): string {
  const id = context.viewer.group?.id;
  if (!id || !UUID.test(id)) throw notMember();
  return id;
}

/** Step one: refused at 2 uploads (409), before the migration (503), or without storage (503). */
export async function startTeamPhoto(context: MainWamContext, input: TeamPhotoStart, now = Date.now()): Promise<{ key: string; uploadUrl: string; token: string }> {
  const groupId = myGroupId(context);
  if (!isR2Configured()) throw noStorage();
  const { migrated, record } = await teamPhotoRecord(groupId);
  if (!migrated) throw waiting();
  if (!record) throw notMember();
  if (!canChange(record.changes)) throw limitReached();
  return uploadAddress(groupId, input, now);
}

/**
 * Step two: the file checked, then kept and counted in one compare-and-set write. A write that finds the count
 * moved (another member saved meanwhile) reads again and tries once more; at 2 it is refused with 409 and the
 * upload removed. The kelompok's old file is removed after the write.
 */
export async function confirmTeamPhoto(context: MainWamContext, input: TeamPhotoConfirm, now = Date.now()): Promise<TeamPhotoView> {
  const groupId = myGroupId(context);
  if (!isR2Configured()) throw noStorage();
  await checkUpload(groupId, input, now);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { migrated, record } = await teamPhotoRecord(groupId);
    if (!migrated) { await discard(input.key); throw waiting(); }
    if (!record) { await discard(input.key); throw notMember(); }
    if (!canChange(record.changes)) { await discard(input.key); throw limitReached(); }
    const at = new Date(now).toISOString();
    const { data, error } = await db().from("mw_groups")
      .update({ photo_key: input.key, photo_changes: record.changes + 1, photo_updated_at: at, photo_updated_by: context.viewer.id })
      .eq("id", groupId).eq("photo_changes", record.changes).select("id");
    if (error) { await discard(input.key); fail(error); }
    if (Array.isArray(data) && data.length > 0) {
      if (record.key && record.key !== input.key) await discard(record.key);
      return teamPhotoView(groupId, { groupId, key: input.key, changes: record.changes + 1, updatedAt: at }, true);
    }
  }
  await discard(input.key);
  throw limitReached();
}

/* ── Admin WAM 2026 ───────────────────────────────────────────────────────────────────────────── */

async function adminRecord(groupId: string): Promise<TeamPhotoRecord> {
  if (!UUID.test(groupId)) throw notFoundGroup();
  const { migrated, record } = await teamPhotoRecord(groupId);
  if (!migrated) throw waiting();
  if (!record) throw notFoundGroup();
  return record;
}

/** Step one for the admin: never limited. */
export async function adminStartTeamPhoto(groupId: string, input: TeamPhotoStart, now = Date.now()): Promise<{ key: string; uploadUrl: string; token: string }> {
  if (!isR2Configured()) throw noStorage();
  await adminRecord(groupId);
  return uploadAddress(groupId, input, now);
}

/** The admin sets the photo: kept, the members' count left as it is. */
export async function adminSetTeamPhoto(groupId: string, input: TeamPhotoConfirm, actorId: string | null, now = Date.now()): Promise<TeamPhotoRecord> {
  if (!isR2Configured()) throw noStorage();
  const before = await adminRecord(groupId);
  await checkUpload(groupId, input, now);
  const at = new Date(now).toISOString();
  const { error } = await db().from("mw_groups").update({ photo_key: input.key, photo_updated_at: at, photo_updated_by: actorId }).eq("id", groupId);
  if (error) { await discard(input.key); fail(error); }
  if (before.key && before.key !== input.key) await discard(before.key);
  return { ...before, key: input.key, updatedAt: at };
}

/** The members' count back to 0 (the photo stays): they may upload 2 times again. */
export async function adminResetTeamPhotoCount(groupId: string): Promise<TeamPhotoRecord> {
  const before = await adminRecord(groupId);
  const { error } = await db().from("mw_groups").update({ photo_changes: 0 }).eq("id", groupId);
  if (error) fail(error);
  return { ...before, changes: 0 };
}

/** The photo removed (the count stays): the card shows the team's name again. */
export async function adminRemoveTeamPhoto(groupId: string, actorId: string | null, now = Date.now()): Promise<TeamPhotoRecord> {
  const before = await adminRecord(groupId);
  const at = new Date(now).toISOString();
  const { error } = await db().from("mw_groups").update({ photo_key: null, photo_updated_at: at, photo_updated_by: actorId }).eq("id", groupId);
  if (error) fail(error);
  await discard(before.key);
  return { ...before, key: null, updatedAt: at };
}
