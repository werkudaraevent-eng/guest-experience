import "server-only";
import { moderationReason, reasonLines, reportNotes, waitingPhotos, ownerNotice, type CommentCard, type ModerationCard, type ModerationDecision, type ModerationReport } from "@/lib/main-wam/panitia/moderation";
import { NOMINATED_PHOTO } from "@/lib/main-wam/momen/access";
import type { ModerateInput } from "@/lib/main-wam/panitia/schemas";
import { REPORT_REASONS, type PhotoStatus, type ReportReason } from "@/lib/main-wam/types";
import { mainWamPath } from "@/lib/routes";
import { ServiceError } from "../../config";
import { databaseError } from "../../http";
import { isR2Configured, presignDownload, removeObjects } from "../../r2";
import { sampleOnlyFor } from "@/lib/main-wam/demo";
import { demoModeration } from "../demo-panitia";
import { demoOn } from "../demo";
import { mwMissing } from "../errors";
import type { MainWamContext } from "../gate";
import type { MainWamViewer } from "@/lib/main-wam/types";
import { trySendMainWamNote } from "../notes";
import { mainWamPeople } from "../people";
import { revokePhotoPoints, withdrawPhotoPoints } from "../poin";
import { db } from "./common";
import { commentModeration, waitingComments } from "./moderation-comments";
import { waitingUpdate } from "./rundown";

/*
 * Moderasi Momen (K08) on the server. Momen (area B) files reports and hides a photo for everyone at
 * its third reporter (status ditinjau); panitia decide here: Sembunyikan, Tampilkan lagi, and Hapus
 * once hidden. Each decision goes through mw_moderate_photo (migration 202611200301): one step with
 * the photo's status, logged (siapa, kapan, apa, and the optional reason the panitia gave: audit L8),
 * refused when another panitia decided first. The uploader is told in fixed words (ownerNotice), never
 * the panitia's reason; reporters are never named. Photos are private: the cards carry short-lived
 * storage addresses made here.
 */

const LINK_SECONDS = 10 * 60;

type ReportRow = { photo_id: string; reason: string; note: string; created_at: string };
type PhotoRow = { id: string; owner_id: string; created_at: string; caption: string | null; status: PhotoStatus; file_key: string; thumb_key: string | null; hidden_by: string | null; hidden_at: string | null; hidden_reason: string | null };
const asReport = (row: ReportRow): ModerationReport => ({
  photoId: row.photo_id, reason: (REPORT_REASONS as readonly string[]).includes(row.reason) ? row.reason as ReportReason : "lainnya", note: row.note ?? "", createdAt: row.created_at,
});

/** Reports on photos still shown or waiting (the queue's source), and panitia's last decisions on them. */
async function queueSource(): Promise<{ reports: ModerationReport[]; decisions: ModerationDecision[]; migrated: boolean }> {
  const { data, error } = await db().from("mw_photo_reports").select("photo_id,reason,note,created_at,mw_photos!inner(status)").in("mw_photos.status", ["tampil", "ditinjau"]).limit(2000);
  if (error) { if (mwMissing(error)) return { reports: [], decisions: [], migrated: false }; databaseError(error); }
  const reports = ((data ?? []) as unknown as ReportRow[]).map(asReport);
  const ids = [...new Set(reports.map(report => report.photoId))];
  if (!ids.length) return { reports, decisions: [], migrated: true };
  const { data: log, error: logError } = await db().from("mw_moderation_log").select("photo_id,acted_at").in("photo_id", ids).in("action", ["sembunyikan", "tampilkan"]).limit(5000);
  if (logError) { if (mwMissing(logError)) return { reports, decisions: [], migrated: false }; databaseError(logError); }
  return { reports, decisions: (log ?? []).map(row => ({ photoId: row.photo_id as string, actedAt: row.acted_at as string })), migrated: true };
}

export type WaitingCounts = { photos: number; comments: number };

/** How many photos and comments wait for panitia (K01's badge and Perlu perhatian). Never throws. */
export async function waitingCounts(viewer?: Pick<MainWamViewer, "demo">): Promise<WaitingCounts> {
  const sample = (): WaitingCounts => { const demo = demoModeration(); return { photos: demo.reported.length, comments: demo.comments.reported.length }; };
  // Mode demo: the sample's queue, in place of the real one for a role the account is not, or while the queue is empty.
  if (viewer && sampleOnlyFor(viewer, "kelola")) return sample();
  const [photos, comments] = await Promise.all([
    queueSource().then(({ reports, decisions }) => waitingPhotos(reports, decisions).size).catch(() => 0),
    waitingComments().then(({ waiting }) => waiting.size).catch(() => 0),
  ]);
  return photos || comments || !(await demoOn().catch(() => false)) ? { photos, comments } : sample();
}

export type ModerationData = {
  migrated: boolean; reported: ModerationCard[]; hidden: ModerationCard[];
  comments: { reported: CommentCard[]; hidden: CommentCard[] };
  now: string;
};

/** Both tabs of Moderasi Momen, photos and comments: Perlu ditinjau (waiting) and Disembunyikan. */
export async function moderationData(now = new Date(), viewer?: Pick<MainWamViewer, "demo">): Promise<ModerationData> {
  const sample = () => ({ migrated: true, ...demoModeration(now), now: now.toISOString() });
  if (viewer && sampleOnlyFor(viewer, "kelola")) return sample();
  const [photos, comments] = await Promise.all([realModeration(now), commentModeration()]);
  const real = { ...photos, comments };
  return [real.reported, real.hidden, comments.reported, comments.hidden].some(list => list.length) || !(await demoOn()) ? real : sample();
}

export async function realModeration(now: Date): Promise<Omit<ModerationData, "comments">> {
  const source = await queueSource();
  if (!source.migrated) return { migrated: false, reported: [], hidden: [], now: now.toISOString() };
  const waiting = waitingPhotos(source.reports, source.decisions);
  const { data: hiddenRows, error: hiddenError } = await db().from("mw_photos").select("id").eq("status", "disembunyikan").order("hidden_at", { ascending: false }).limit(100);
  if (hiddenError) databaseError(hiddenError);
  const ids = [...new Set([...waiting, ...(hiddenRows ?? []).map(row => row.id as string)])];
  if (!ids.length) return { migrated: true, reported: [], hidden: [], now: now.toISOString() };

  const [{ data: photos, error }, { data: allReports, error: reportsError }, people] = await Promise.all([
    db().from("mw_photos").select("id,owner_id,created_at,caption,status,file_key,thumb_key,hidden_by,hidden_at,hidden_reason").in("id", ids),
    db().from("mw_photo_reports").select("photo_id,reason,note,created_at").in("photo_id", ids).limit(5000),
    mainWamPeople(),
  ]);
  if (error) databaseError(error);
  if (reportsError) databaseError(reportsError);
  const reportsOf = new Map<string, ModerationReport[]>();
  for (const report of ((allReports ?? []) as ReportRow[]).map(asReport)) reportsOf.set(report.photoId, [...(reportsOf.get(report.photoId) ?? []), report]);
  const signed = isR2Configured();
  const link = async (key: string | null) => (signed && key ? presignDownload(key, { seconds: LINK_SECONDS }).catch(() => null) : null);

  const cards = await Promise.all(((photos ?? []) as PhotoRow[]).map(async (photo): Promise<ModerationCard> => {
    const reports = reportsOf.get(photo.id) ?? [];
    const latest = Math.max(0, ...reports.map(report => Date.parse(report.createdAt)));
    const [thumb, large] = await Promise.all([link(photo.thumb_key ?? photo.file_key), link(photo.file_key)]);
    return {
      id: photo.id, owner: people.get(photo.owner_id)?.name ?? "Tanpa nama", createdAt: photo.created_at, caption: photo.caption ?? "", status: photo.status,
      reports: reports.length, reasons: reasonLines(reports), notes: reportNotes(reports), thumb, large,
      hiddenBy: photo.status === "disembunyikan" && photo.hidden_by ? people.get(photo.hidden_by)?.name ?? null : null, hiddenAt: photo.status === "disembunyikan" ? photo.hidden_at : null,
      hiddenReason: photo.status === "disembunyikan" ? photo.hidden_reason ?? "" : "",
      reportedAt: latest ? new Date(latest).toISOString() : undefined,
    };
  }));
  return {
    migrated: true, now: now.toISOString(),
    reported: cards.filter(card => card.status !== "disembunyikan" && waiting.has(card.id)).sort((a, b) => Date.parse(b.reportedAt ?? "") - Date.parse(a.reportedAt ?? "")),
    hidden: cards.filter(card => card.status === "disembunyikan").sort((a, b) => Date.parse(b.hiddenAt ?? "") - Date.parse(a.hiddenAt ?? "")),
  };
}

/** A panitia's decision on one photo, with the reason they gave (Sembunyikan, Hapus); the uploader is told. */
export async function moderatePhoto(context: MainWamContext, id: string, input: ModerateInput): Promise<void> {
  return moderatePhotoBy(context.viewer.id, id, input);
}

/** The same decision by an employee id: Admin WAM signs it with the admin's own account. `quiet`: the uploader is not told. */
export async function moderatePhotoBy(by: string, id: string, input: ModerateInput, quiet = false): Promise<void> {
  const reason = input.action === "tampilkan" ? "" : moderationReason(input.reason, input.note);
  const { data, error } = await db().rpc("mw_moderate_photo", { p_photo: id, p_action: input.action, p_from: input.from, p_by: by, p_reason: reason });
  if (error) {
    if (mwMissing(error)) throw waitingUpdate();
    if (error.message === "PHOTO_GONE") throw new ServiceError(404, "Foto ini sudah tidak ada.");
    if (error.message === "PHOTO_HANDLED") throw new ServiceError(409, "Foto ini baru saja ditangani panitia lain. Daftar dimuat ulang.");
    if (error.message === "PHOTO_INVALID") throw new ServiceError(422, "Tindakan ini tidak bisa untuk foto ini.");
    if (error.code === "23503") throw new ServiceError(409, NOMINATED_PHOTO);
    databaseError(error);
  }
  const result = ((data ?? []) as { out_owner: string | null; out_row: Record<string, unknown> | null }[])[0];
  await afterDecision(id, input, result?.out_owner ?? null, result?.out_row ?? null, by, quiet);
}

/** What follows a decision on a photo, whoever took it: its files after a Hapus, its points, and the uploader's note. */
async function afterDecision(id: string, input: ModerateInput, owner: string | null, row: Record<string, unknown> | null, by: string | null, quiet: boolean): Promise<void> {
  if (input.action === "hapus") {
    const keys = Object.entries(row ?? {}).filter(([column, value]) => column.endsWith("_key") && typeof value === "string" && value.startsWith("main-wam/momen/")).map(([, value]) => value as string);
    if (keys.length && isR2Configured()) await removeObjects(keys).catch(() => console.error("main-wam: berkas foto yang dihapus panitia masih tersimpan", id));
    await revokePhotoPoints(id);
  }
  // A hidden post gives no points (owner, 31 Dec 2026); shown again, it has them back.
  const settled = input.action === "hapus" || await withdrawPhotoPoints(id, input.action === "sembunyikan");
  // Tampilkan lagi for a photo that was never hidden: nothing changed for the uploader.
  if (owner && !quiet && !(input.action === "tampilkan" && input.from === "tampil")) await tellOwner(owner, id, input.action, by);
  if (!settled) throw new ServiceError(500, input.action === "sembunyikan" ? "Postingan sudah disembunyikan, tetapi poinnya belum ditarik. Tampilkan lagi, lalu sembunyikan sekali lagi." : "Postingan sudah tampil lagi, tetapi poinnya belum kembali. Sembunyikan, lalu tampilkan sekali lagi.");
}

const tellOwner = (owner: string, id: string, action: ModerateInput["action"], by: string | null) => trySendMainWamNote({
  kind: "momen", title: "Momen", body: ownerNotice[action], to: { people: [owner], label: "Pengunggah" },
  link: mainWamPath.moments({ foto: id }), by, photoHidden: action !== "tampilkan",
});

/**
 * The same decisions by the super admin, who signs in without an account of their own: mw_moderate_photo asks for a
 * person, so the change is written here as a comment's is (only while the photo still has the status they saw, else
 * 409; Hapus only once hidden), and the log says "Super admin" in its reason.
 */
export async function moderatePhotoAsSuper(id: string, input: ModerateInput, quiet = false): Promise<void> {
  if ((input.action === "sembunyikan") === (input.from === "disembunyikan")) throw new ServiceError(422, "Tindakan ini tidak bisa untuk foto ini.");
  const reason = ["Super admin", input.action === "tampilkan" ? "" : moderationReason(input.reason, input.note)].filter(Boolean).join(" · ").slice(0, 300);
  // Before a Hapus: the reports go with the photo.
  const { count } = await db().from("mw_photo_reports").select("photo_id", { count: "exact", head: true }).eq("photo_id", id);
  const photos = db().from("mw_photos");
  const { data, error } = await (input.action === "hapus" ? photos.delete()
    : photos.update(input.action === "sembunyikan" ? { status: "disembunyikan", hidden_by: null, hidden_at: new Date().toISOString(), hidden_reason: reason } : { status: "tampil", hidden_by: null, hidden_at: null, hidden_reason: "" })
  ).eq("id", id).eq("status", input.from).select("*");
  if (error) {
    if (mwMissing(error)) throw waitingUpdate();
    if (error.code === "23503") throw new ServiceError(409, NOMINATED_PHOTO);
    databaseError(error);
  }
  const row = ((data ?? []) as ({ owner_id: string } & Record<string, unknown>)[])[0];
  if (!row) throw new ServiceError(409, "Foto ini baru saja ditangani panitia lain, atau sudah dihapus. Muat ulang.");
  const { error: logError } = await db().from("mw_moderation_log").insert({ photo_id: id, owner_id: row.owner_id, action: input.action, from_status: input.from, reason, reports: count ?? 0, acted_by: null });
  await afterDecision(id, input, row.owner_id, row, null, quiet);
  if (logError) databaseError(logError);
}
