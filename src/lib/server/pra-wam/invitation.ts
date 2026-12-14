import "server-only";
import { INVITE_EVENT, departmentOf, invitationCalendar, pickInvitation, rankSessions, type InvitationData, type InviteSession, type RsvpStatus } from "@/lib/pra-wam/invitation";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";
import { notMigrated, type Member } from "./session";

/*
 * Undangan ITAMxBOD 2026 (14 Des 2026), the server half: which invitation a person has, their answer,
 * and the calendar file. Everything works before migration 202612140001 runs: no invitation is shown.
 */

type SessionRow = { id: string; title: string; starts_at: string | null; ends_at: string | null; location: string | null };

const toSession = (row: SessionRow): InviteSession | null =>
  row.starts_at && row.ends_at ? { id: row.id, title: row.title, startsAt: row.starts_at, endsAt: row.ends_at, place: row.location ?? "" } : null;

/** Every published invitation session, earliest first; null while the migration has not run. */
async function inviteSessions(): Promise<InviteSession[] | null> {
  const { data, error } = await createPrivilegedClient().from("pw_sessions").select("id,title,starts_at,ends_at,location")
    .eq("invite", true).eq("status", "terbit").order("starts_at", { ascending: true });
  if (error) { if (notMigrated(error)) return null; databaseError(error); }
  return ((data ?? []) as SessionRow[]).map(toSession).filter((item): item is InviteSession => !!item);
}

async function mySessionIds(employeeId: string, sessionIds: string[]): Promise<Set<string>> {
  if (!sessionIds.length) return new Set();
  const { data, error } = await createPrivilegedClient().from("pw_session_participants").select("session_id").eq("employee_id", employeeId).in("session_id", sessionIds);
  if (error) databaseError(error);
  return new Set((data ?? []).map(row => row.session_id as string));
}

async function myResponse(employeeId: string, sessionId: string): Promise<RsvpStatus | null> {
  const { data, error } = await createPrivilegedClient().from("pw_invite_rsvps").select("status").eq("employee_id", employeeId).eq("session_id", sessionId).maybeSingle();
  if (error) { if (notMigrated(error)) return null; databaseError(error); }
  return data?.status === "hadir" || data?.status === "izin" ? data.status : null;
}

/** The person's invitation, or null when they have none (no session of theirs, all over, or not set up yet). */
export async function myInvitation(member: Pick<Member, "id" | "name" | "roles">, silhouette: string | null, now = new Date()): Promise<InvitationData | null> {
  // The BOD host the sessions; they are not invited to them.
  if (member.roles.includes("bod")) return null;
  const all = await inviteSessions();
  if (!all?.length) return null;
  const mine = await mySessionIds(member.id, all.map(item => item.id));
  const pick = pickInvitation(all, mine, now);
  if (!pick) return null;
  const rank = rankSessions(all).get(pick.id) ?? { day: 1, session: 1 };
  return {
    sessionId: pick.id, person: member.name, department: departmentOf(pick.title), dayNo: rank.day, sessionNo: rank.session,
    startsAt: pick.startsAt, endsAt: pick.endsAt, place: pick.place, silhouette, response: await myResponse(member.id, pick.id),
  };
}

/** The session, if the person takes part in it and it is an invitation; otherwise a 404 that tells nothing more. */
async function ownSession(member: Pick<Member, "id">, sessionId: string): Promise<InviteSession> {
  const all = await inviteSessions();
  const found = all?.find(item => item.id === sessionId);
  if (!found || !(await mySessionIds(member.id, [sessionId])).has(sessionId)) throw new ServiceError(404, "Undangan tidak ditemukan.");
  return found;
}

/** Saves "hadir" or "izin" for the person's own invitation; answering again replaces the answer. */
export async function respondInvitation(member: Pick<Member, "id">, sessionId: string, status: RsvpStatus): Promise<RsvpStatus> {
  await ownSession(member, sessionId);
  const { error } = await createPrivilegedClient().from("pw_invite_rsvps")
    .upsert({ session_id: sessionId, employee_id: member.id, status, responded_at: new Date().toISOString() }, { onConflict: "session_id,employee_id" });
  if (error) { if (notMigrated(error)) throw new ServiceError(503, "Undangan menunggu migrasi 202612140001."); databaseError(error); }
  return status;
}

/** The calendar file of the person's own invitation (only after they answered "hadir"). */
export async function invitationFile(member: Pick<Member, "id">, sessionId: string): Promise<{ name: string; body: string }> {
  const session = await ownSession(member, sessionId);
  if ((await myResponse(member.id, sessionId)) !== "hadir") throw new ServiceError(409, "Konfirmasi hadir dulu untuk menyimpan ke kalender.");
  return { name: `${INVITE_EVENT.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.ics`, body: invitationCalendar(session) };
}
