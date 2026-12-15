import "server-only";
import { chairCount, type SeatOccupant, type SeatingData } from "@/lib/pra-wam/invitation-seating";
import { INVITE_EVENT, departmentOf, invitationCalendar, pickInvitation, rankSessions, type InvitationData, type InviteSession, type RsvpStatus } from "@/lib/pra-wam/invitation";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";
import { startersOf } from "./colleagues";
import { activePeople, hasSeats, mbtiOf, seatRows } from "./invitation-seats";
import { currentForm } from "./questionnaire";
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
    startsAt: pick.startsAt, endsAt: pick.endsAt, place: pick.place, silhouette, response: await myResponse(member.id, pick.id), seatsReady: await hasSeats(pick.id),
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

/**
 * The person's chair in the meeting room, once they answered "hadir": the plan the panitia set in Admin WAM →
 * Denah duduk (nobody picks their own chair). Who sits in each chair goes along (name, department, role, and up
 * to two answers marked "Rekan bisa lihat ini" as conversation starters), so the plan can say who is beside the
 * person; they are the session's own people and the hosts, nobody else.
 */
export async function seatingFor(member: Pick<Member, "id">, sessionId: string): Promise<SeatingData> {
  await ownSession(member, sessionId);
  if ((await myResponse(member.id, sessionId)) !== "hadir") throw new ServiceError(409, "Konfirmasi hadir dulu untuk melihat tempat duduk.");
  const rows = await seatRows(sessionId);
  if (!rows?.length) throw new ServiceError(409, "Denah duduk sesi ini belum diatur panitia.");
  const people = new Map((await activePeople(rows.map(row => row.employeeId))).map(person => [person.id, person]));
  // A chair whose person left Data karyawan reads as empty.
  const seated = rows.filter(row => people.has(row.employeeId));
  const total = chairCount(seated.map(row => row.seatNo));
  // Conversation starters are a bonus: without the questionnaire (or if it fails) the plan still shows names.
  // The MBTI is a bonus too: a failed read leaves the names and chairs as they are.
  const mbti = await mbtiOf(seated.map(row => row.employeeId)).catch(() => new Map<string, string>());
  const starters = await currentForm().then(form => (form ? startersOf(form, seated.map(row => row.employeeId), new Map([...people].map(([id, person]) => [id, person.name]))) : new Map())).catch(() => new Map());
  const seats: (SeatOccupant | null)[] = Array.from({ length: total }, () => null);
  for (const row of seated) {
    const person = people.get(row.employeeId)!;
    if (row.seatNo < total) seats[row.seatNo] = { name: person.name, department: person.department, role: row.role, mbti: mbti.get(row.employeeId) ?? null, starters: starters.get(row.employeeId) ?? [] };
  }
  const mine = seated.find(row => row.employeeId === member.id)?.seatNo ?? null;
  return { sessionId, total, mine, seats };
}
