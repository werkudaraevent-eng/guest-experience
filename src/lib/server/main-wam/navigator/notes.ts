import "server-only";
import type { NavigatorNoteState } from "@/lib/main-wam/navigator-catatan";
import { ServiceError } from "../../config";
import { createPrivilegedClient } from "../../supabase/admin";
import { mwFail, mwMissing } from "../errors";

/*
 * Catatanku (Navigator WAM, 23 Dec 2026): one private note per Navigator and session in mw_navigator_notes
 * (migration 202612230003). Only the writer's own row is ever read or written: every query is keyed by the
 * signed-in person's id, never an id from the request. Before the migration the reader answers `waiting`
 * and the writer 503 "menunggu pembaruan sistem".
 */

export const NAVIGATOR_NOTES_MIGRATION = "202612230003_main_wam_navigator_catatan.sql";
const TABLE = "mw_navigator_notes";
const db = () => createPrivilegedClient();

/** The person's note on one session. Never throws: a missing table is `waiting`, any other failure `failed`. */
export async function readNavigatorNote(employeeId: string, sessionId: string): Promise<NavigatorNoteState> {
  try {
    const { data, error } = await db().from(TABLE).select("body,updated_at").eq("employee_id", employeeId).eq("session_id", sessionId).maybeSingle();
    if (error) return mwMissing(error) ? { state: "waiting" } : { state: "failed" };
    const row = data as { body?: string | null; updated_at?: string | null } | null;
    return { state: "ready", body: row?.body ?? "", updatedAt: row?.updated_at ?? null };
  } catch { return { state: "failed" }; }
}

/**
 * Keeps the person's note on one session (already checked: at most 1000 characters). A note of only spaces
 * clears it (the row goes). An unknown session is 404; before the migration 503.
 */
export async function saveNavigatorNote(employeeId: string, sessionId: string, body: string, now: Date): Promise<{ body: string; updatedAt: string | null }> {
  if (!body.trim()) {
    const { error } = await db().from(TABLE).delete().eq("employee_id", employeeId).eq("session_id", sessionId);
    if (error) mwFail(error, NAVIGATOR_NOTES_MIGRATION);
    return { body: "", updatedAt: null };
  }
  const updatedAt = now.toISOString();
  const { error } = await db().from(TABLE).upsert({ employee_id: employeeId, session_id: sessionId, body, updated_at: updatedAt }, { onConflict: "employee_id,session_id" });
  if (error) {
    // The session is not there (removed while the sheet was open, or never was).
    if (error.code === "23503") throw new ServiceError(404, "Sesi tidak ditemukan.");
    mwFail(error, NAVIGATOR_NOTES_MIGRATION);
  }
  return { body, updatedAt };
}
