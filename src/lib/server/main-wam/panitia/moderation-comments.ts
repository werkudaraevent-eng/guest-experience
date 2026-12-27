import "server-only";
import { commentReasonLines, moderationReason, waitingPhotos, type CommentCard } from "@/lib/main-wam/panitia/moderation";
import type { ModerateCommentInput } from "@/lib/main-wam/panitia/schemas";
import { COMMENT_REPORT_REASONS, type CommentReportReason } from "@/lib/main-wam/types";
import { ServiceError } from "../../config";
import { databaseError } from "../../http";
import { isR2Configured, presignDownload } from "../../r2";
import { mwMissing } from "../errors";
import { mainWamPeople } from "../people";
import { scheduleInteractionPoints } from "../poin";
import { db } from "./common";
import { waitingUpdate } from "./rundown";

/*
 * Comments in Moderasi Momen (K08). People report a comment from the comments sheet
 * (mw_photo_comment_reports); it stays up until panitia decide here: Sembunyikan, Biarkan tampil, and
 * Hapus once hidden (status dihapus, the row stays). Each decision is an entry of mw_moderation_log like
 * a photo's, with the comment's id in photo_id (that column has no foreign key, ids are uuids), so a
 * comment waits by the same rule as a photo: a report newer than the last decision.
 */

const LINK_SECONDS = 10 * 60;
const COLUMNS = "id,photo_id,employee_id,body,created_at,status,hidden_by,hidden_at,hidden_reason";

type ReportRow = { comment_id: string; reason: string; note: string | null; created_at: string };
type CommentRow = { id: string; photo_id: string; employee_id: string; body: string; created_at: string; status: string; hidden_by: string | null; hidden_at: string | null; hidden_reason: string | null };
type PostRow = { id: string; owner_id: string; file_key: string | null; thumb_key: string | null };

const reasonOf = (value: string): CommentReportReason => ((COMMENT_REPORT_REASONS as readonly string[]).includes(value) ? value as CommentReportReason : "lainnya");

/** The shown comments with a report newer than panitia's last decision on them. */
export async function waitingComments(): Promise<{ waiting: Set<string>; migrated: boolean }> {
  const { data, error } = await db().from("mw_photo_comment_reports").select("comment_id,created_at,mw_photo_comments!inner(status)").eq("mw_photo_comments.status", "tampil").limit(2000);
  if (error) { if (mwMissing(error)) return { waiting: new Set(), migrated: false }; databaseError(error); }
  const reports = ((data ?? []) as unknown as ReportRow[]).map(row => ({ photoId: row.comment_id, reason: "lainnya" as const, note: "", createdAt: row.created_at }));
  const ids = [...new Set(reports.map(report => report.photoId))];
  if (!ids.length) return { waiting: new Set(), migrated: true };
  const { data: log, error: logError } = await db().from("mw_moderation_log").select("photo_id,acted_at").in("photo_id", ids).in("action", ["sembunyikan", "tampilkan"]).limit(5000);
  if (logError) { if (mwMissing(logError)) return { waiting: new Set(), migrated: false }; databaseError(logError); }
  return { waiting: waitingPhotos(reports, (log ?? []).map(row => ({ photoId: row.photo_id as string, actedAt: row.acted_at as string }))), migrated: true };
}

/** The comments waiting for panitia and the ones they hid. */
export async function commentModeration(): Promise<{ reported: CommentCard[]; hidden: CommentCard[] }> {
  const { waiting, migrated } = await waitingComments();
  if (!migrated) return { reported: [], hidden: [] };
  const [reported, hidden] = await Promise.all([
    waiting.size ? db().from("mw_photo_comments").select(COLUMNS).in("id", [...waiting]).eq("status", "tampil") : Promise.resolve({ data: [], error: null }),
    db().from("mw_photo_comments").select(COLUMNS).eq("status", "disembunyikan").order("hidden_at", { ascending: false }).limit(100),
  ]);
  if (reported.error) databaseError(reported.error);
  if (hidden.error) databaseError(hidden.error);
  const rows = [...(reported.data ?? []), ...(hidden.data ?? [])] as CommentRow[];
  if (!rows.length) return { reported: [], hidden: [] };

  const [{ data: reportRows, error: reportsError }, { data: posts, error: postsError }, people] = await Promise.all([
    db().from("mw_photo_comment_reports").select("comment_id,reason,note,created_at").in("comment_id", rows.map(row => row.id)).limit(5000),
    db().from("mw_photos").select("id,owner_id,file_key,thumb_key").in("id", [...new Set(rows.map(row => row.photo_id))]),
    mainWamPeople(),
  ]);
  if (reportsError) databaseError(reportsError);
  if (postsError) databaseError(postsError);
  const reportsOf = new Map<string, ReportRow[]>();
  for (const report of (reportRows ?? []) as ReportRow[]) reportsOf.set(report.comment_id, [...(reportsOf.get(report.comment_id) ?? []), report]);
  const signed = isR2Configured();
  const link = async (key: string | null) => (signed && key ? presignDownload(key, { seconds: LINK_SECONDS }).catch(() => null) : null);
  const postOf = new Map(await Promise.all(((posts ?? []) as PostRow[]).map(async post => {
    const [thumb, large] = await Promise.all([link(post.thumb_key ?? post.file_key), link(post.file_key)]);
    return [post.id, { owner: people.get(post.owner_id)?.name ?? "Tanpa nama", thumb, large }] as const;
  })));

  const card = (row: CommentRow): CommentCard => {
    const reports = [...(reportsOf.get(row.id) ?? [])].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    const isHidden = row.status === "disembunyikan", post = postOf.get(row.photo_id);
    return {
      id: row.id, author: people.get(row.employee_id)?.name ?? "Tanpa nama", postOwner: post?.owner ?? "Tanpa nama", body: row.body, createdAt: row.created_at,
      status: isHidden ? "disembunyikan" : "tampil", reports: reports.length, reportedAt: reports[0]?.created_at,
      reasons: commentReasonLines(reports.map(report => ({ reason: reasonOf(report.reason) }))), notes: reports.map(report => (report.note ?? "").trim()).filter(Boolean).slice(0, 2),
      thumb: post?.thumb ?? null, large: post?.large ?? null,
      hiddenBy: isHidden && row.hidden_by ? people.get(row.hidden_by)?.name ?? null : null, hiddenAt: isHidden ? row.hidden_at : null, hiddenReason: isHidden ? row.hidden_reason ?? "" : "",
    };
  };
  return { reported: ((reported.data ?? []) as CommentRow[]).map(card), hidden: ((hidden.data ?? []) as CommentRow[]).map(card) };
}

/**
 * One decision on a comment, by an employee (null: an admin signed in with the shared password). Written
 * only while the comment still has the status they saw, else 409: another panitia was first.
 */
export async function moderateCommentBy(by: string | null, id: string, input: ModerateCommentInput): Promise<void> {
  if ((input.action === "sembunyikan" && input.from !== "tampil") || (input.action === "hapus" && input.from !== "disembunyikan")) throw new ServiceError(422, "Tindakan ini tidak bisa untuk komentar ini.");
  const reason = input.action === "tampilkan" ? "" : moderationReason(input.reason, input.note);
  // Biarkan tampil changes nothing on the comment; the entry in the log is the decision.
  const values = input.action === "sembunyikan" ? { status: "disembunyikan", hidden_by: by, hidden_at: new Date().toISOString(), hidden_reason: reason || null }
    : input.action === "hapus" ? { status: "dihapus" }
    : { status: "tampil", hidden_by: null, hidden_at: null, hidden_reason: null };
  const { data, error } = await db().from("mw_photo_comments").update(values).eq("id", id).eq("status", input.from).select("id,employee_id");
  if (error) { if (mwMissing(error)) throw waitingUpdate(); databaseError(error); }
  const row = ((data ?? []) as { employee_id: string }[])[0];
  if (!row) throw new ServiceError(409, "Komentar ini baru saja ditangani panitia lain. Daftar dimuat ulang.");
  scheduleInteractionPoints(row.employee_id); // a hidden comment gives no points, one shown again does
  const { count } = await db().from("mw_photo_comment_reports").select("comment_id", { count: "exact", head: true }).eq("comment_id", id);
  const { error: logError } = await db().from("mw_moderation_log").insert({ photo_id: id, owner_id: row.employee_id, action: input.action, from_status: input.from, reason: reason.slice(0, 300), reports: count ?? 0, acted_by: by });
  if (logError) databaseError(logError);
}
