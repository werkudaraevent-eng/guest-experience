import "server-only";
import { checkInState, checkInWindow, timeRange } from "@/lib/main-wam/rundown";
import { adhocTimes, type AdhocInput } from "@/lib/main-wam/panitia/face-tablet";
import { SESSION_COLUMNS, sessionFromRow } from "@/lib/main-wam/rows";
import type { MwSession } from "@/lib/main-wam/types";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";
import { mwFail, mwMissing } from "./errors";

/*
 * Absen dadakan (owner, 29 Dec 2026; KONTRAK, Absen dadakan): a check-in the panitia start on the tablet for something the rundown
 * does not have. It is a mw_sessions row marked attendance_only, always a draft, so everything participants see leaves
 * it out; the readers here are the only ones that ask for it.
 */

export const ADHOC_MIGRATION = "202612290060_main_wam_absen_dadakan.sql";
const db = () => createPrivilegedClient();

export type AdhocSession = { session: MwSession; checkIns: number };
type Row = Record<string, unknown> & { mw_attendance?: { count: number }[] };

/** Every absen dadakan with how many checked in; `ready: false` before the migration. */
export async function adhocSessions(): Promise<{ data: AdhocSession[]; ready: boolean }> {
  const { data, error } = await db().from("mw_sessions").select(`${SESSION_COLUMNS},mw_attendance(count)`).eq("attendance_only", true).order("starts_at").limit(200);
  if (error) {
    if (mwMissing(error)) return { data: [], ready: false };
    databaseError(error);
  }
  return { data: ((data ?? []) as unknown as Row[]).map(row => ({ session: sessionFromRow(row), checkIns: row.mw_attendance?.[0]?.count ?? 0 })), ready: true };
}

/** Their ids, for the admin lists that show drafts and must leave them out. */
export async function adhocIds(): Promise<ReadonlySet<string>> {
  const { data, error } = await db().from("mw_sessions").select("id").eq("attendance_only", true).limit(200);
  if (error && !mwMissing(error)) databaseError(error);
  return new Set(((data ?? []) as { id: string }[]).map(row => row.id));
}

/** The hours the panitia read. An absen dadakan (the only draft in their lists) has none of its own: when its check-in runs. */
export const attendanceTime = (session: MwSession) => timeRange(session.status === "draf" ? { ...session, endsAt: checkInWindow(session).closes } : session);

/** May the panitia take attendance at this session? Any published one but a meal, and every absen dadakan. */
export async function takesAttendance(session: MwSession): Promise<boolean> {
  if (session.status === "terbit") return session.kind !== "makan";
  if (session.status !== "draf" || !session.usesAttendance) return false;
  const { data, error } = await db().from("mw_sessions").select("id").eq("id", session.id).eq("attendance_only", true).maybeSingle();
  if (error && !mwMissing(error)) databaseError(error);
  return !!data;
}

/**
 * The first check-in of a rundown session marks it "pakai absen". Only then, so a session opened on the tablet by
 * mistake stays as it was. The version moves too: an admin with the form open does not save the mark away unseen.
 */
export async function markUsesAttendance(session: MwSession, now: Date): Promise<void> {
  if (session.usesAttendance) return;
  const { error } = await db().from("mw_sessions").update({ uses_attendance: true, updated_at: now.toISOString() }).eq("id", session.id).eq("uses_attendance", false);
  if (error) mwFail(error);
}

/** Starts one now. The same name still open is that one (a double tap, a second tablet at the other door). */
export async function startAdhoc(input: AdhocInput, now = new Date()): Promise<MwSession> {
  const { data, ready } = await adhocSessions();
  if (!ready) mwFail({ code: "42703" }, ADHOC_MIGRATION);
  const name = input.title.toLocaleLowerCase("id");
  const same = data.find(({ session }) => session.title.toLocaleLowerCase("id") === name && checkInState(session, now) === "buka");
  if (same) return same.session;
  const { data: made, error } = await db().from("mw_sessions")
    .insert({ title: input.title, kind: "sesi", status: "draf", uses_attendance: true, attendance_only: true, ...adhocTimes(input.hours, now) })
    .select(SESSION_COLUMNS).single();
  if (error) mwFail(error, ADHOC_MIGRATION);
  return sessionFromRow(made as unknown as Record<string, unknown>);
}
