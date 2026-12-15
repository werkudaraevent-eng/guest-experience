import "server-only";
import { MBTI_PATTERN, SEAT_CAPACITY, SEAT_ROLES, autoSeats, type SeatAssignment, type SeatCandidate, type SeatPlan, type SeatPlanSession, type SeatRole } from "@/lib/pra-wam/invitation-seating";
import { ServiceError } from "../config";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";
import { notMigrated } from "./session";

/*
 * Denah duduk ITAMxBOD 2026 (15 Des 2026), the data half: the panitia seats everyone (Admin WAM → Denah duduk),
 * nobody picks their own chair. pw_invite_seats holds one chair per person per session; before migration
 * 202612150001 nothing is seated and the admin page says it waits.
 */

export const SEAT_MIGRATION = "202612150001_wam_invite_seats.sql";
/** Executive Office (Corporate) hosts every session with the BOD. */
const HOST_DEPARTMENT = "Corporate";

type SeatRow = { seat_no: number; employee_id: string; role: string };

const roleOf = (value: string): SeatRole => (SEAT_ROLES as readonly string[]).includes(value) ? (value as SeatRole) : "peserta";

/** The chairs set for a session; null while the migration has not run. */
export async function seatRows(sessionId: string): Promise<SeatAssignment[] | null> {
  const { data, error } = await createPrivilegedClient().from("pw_invite_seats").select("seat_no,employee_id,role").eq("session_id", sessionId).order("seat_no", { ascending: true });
  if (error) { if (notMigrated(error)) return null; databaseError(error); }
  return ((data ?? []) as SeatRow[]).map(row => ({ seatNo: row.seat_no, employeeId: row.employee_id, role: roleOf(row.role) }));
}

/** Whether the panitia has seated anyone in the session yet (the participants' button waits for it). */
export async function hasSeats(sessionId: string): Promise<boolean> {
  const { data, error } = await createPrivilegedClient().from("pw_invite_seats").select("seat_no").eq("session_id", sessionId).limit(1);
  if (error) { if (notMigrated(error)) return false; databaseError(error); }
  return (data ?? []).length > 0;
}

/** The BOD and Executive Office, who sit in every invitation session, with the role each starts with (someone in both is BOD). */
export async function hostRoles(): Promise<Map<string, SeatRole>> {
  const client = createPrivilegedClient();
  const [bod, office] = await Promise.all([
    client.from("pw_roles").select("employee_id").eq("role", "bod"),
    client.from("employees").select("id").eq("department", HOST_DEPARTMENT).eq("active", true),
  ]);
  if (bod.error) databaseError(bod.error);
  if (office.error) databaseError(office.error);
  const roles = new Map<string, SeatRole>((office.data ?? []).map(row => [row.id as string, "eo"]));
  for (const row of bod.data ?? []) roles.set(row.employee_id as string, "bod");
  return roles;
}

/**
 * The MBTI type HR holds for each person (pw_person_mbti, loaded by panitia from the HR sheet). The room sees it
 * next to the name. A person with none (daily workers, interns) or a table that is not there yet is simply missing.
 */
export const MBTI_MIGRATION = "202612160003_wam_person_mbti.sql";
export async function mbtiOf(ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const { data, error } = await createPrivilegedClient().from("pw_person_mbti").select("employee_id,mbti").in("employee_id", ids);
  if (error) { if (notMigrated(error)) return new Map(); databaseError(error); }
  return new Map((data ?? []).filter(row => MBTI_PATTERN.test(String(row.mbti))).map(row => [row.employee_id as string, String(row.mbti)]));
}

type Person = { id: string; name: string; department: string };
export async function activePeople(ids: string[]): Promise<Person[]> {
  if (!ids.length) return [];
  const { data, error } = await createPrivilegedClient().from("employees").select("id,full_name,department").in("id", ids).eq("active", true);
  if (error) databaseError(error);
  return (data ?? []).map(row => ({ id: row.id as string, name: String(row.full_name ?? ""), department: String(row.department ?? "") }));
}

async function participantIds(sessionId: string): Promise<string[]> {
  const { data, error } = await createPrivilegedClient().from("pw_session_participants").select("employee_id").eq("session_id", sessionId);
  if (error) databaseError(error);
  return (data ?? []).map(row => row.employee_id as string);
}

/** Who may sit in a session: the people in it and the BOD and Executive Office, active only, by name. */
export async function seatCandidates(sessionId: string): Promise<SeatCandidate[]> {
  const [participants, hosts] = await Promise.all([participantIds(sessionId), hostRoles()]);
  const people = await activePeople([...new Set([...participants, ...hosts.keys()])]);
  return people.map((person): SeatCandidate => ({ ...person, suggested: hosts.get(person.id) ?? "peserta" })).sort((a, b) => a.name.localeCompare(b.name, "id") || a.id.localeCompare(b.id));
}

async function inviteSession(sessionId: string): Promise<SeatPlanSession> {
  const { data, error } = await createPrivilegedClient().from("pw_sessions").select("id,title,starts_at,ends_at,location").eq("id", sessionId).eq("invite", true).maybeSingle();
  if (error) databaseError(error);
  if (!data) throw new ServiceError(404, "Sesi undangan tidak ditemukan.");
  return { id: data.id as string, title: data.title as string, startsAt: (data.starts_at as string | null) ?? null, endsAt: (data.ends_at as string | null) ?? null, place: String(data.location ?? "") };
}

/** One session's seating for the admin: who may sit, and who sits where. */
export async function seatPlan(sessionId: string): Promise<SeatPlan> {
  const session = await inviteSession(sessionId);
  const [rows, candidates] = await Promise.all([seatRows(sessionId), seatCandidates(sessionId)]);
  // Someone seated and then taken out of the session still shows, marked, so the panitia can free the chair.
  const known = new Set(candidates.map(item => item.id));
  const away = await activePeople((rows ?? []).map(row => row.employeeId).filter(id => !known.has(id)));
  return { migrated: rows !== null, session, candidates: [...candidates, ...away.map((person): SeatCandidate => ({ ...person, suggested: "peserta", away: true }))], seats: rows ?? [] };
}

/** How many chairs are set per session, for the session list. */
export async function seatCounts(sessionIds: string[]): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (!sessionIds.length) return counts;
  const { data, error } = await createPrivilegedClient().from("pw_invite_seats").select("session_id").in("session_id", sessionIds);
  if (error) { if (notMigrated(error)) return counts; databaseError(error); }
  for (const row of data ?? []) counts.set(row.session_id as string, (counts.get(row.session_id as string) ?? 0) + 1);
  return counts;
}

const waiting = () => new ServiceError(503, `Denah duduk menunggu migrasi ${SEAT_MIGRATION}.`);

/**
 * Seats one chair (employeeId null empties it). The person must be allowed in the session; a person sits in
 * one chair, so seating them here frees their old one, and whoever sat here leaves.
 */
export async function saveSeat(sessionId: string, seatNo: number, employeeId: string | null, role: SeatRole): Promise<SeatPlan> {
  if (!Number.isInteger(seatNo) || seatNo < 0 || seatNo >= SEAT_CAPACITY) throw new ServiceError(400, "Kursi itu tidak ada di denah.");
  await inviteSession(sessionId);
  const client = createPrivilegedClient();
  if (employeeId === null) {
    const { error } = await client.from("pw_invite_seats").delete().eq("session_id", sessionId).eq("seat_no", seatNo);
    if (error) { if (notMigrated(error)) throw waiting(); databaseError(error); }
    return seatPlan(sessionId);
  }
  const candidates = await seatCandidates(sessionId);
  if (!candidates.some(item => item.id === employeeId)) throw new ServiceError(400, "Orang itu tidak ada di sesi ini.");
  // Free the person's old chair first: one chair per person.
  const freed = await client.from("pw_invite_seats").delete().eq("session_id", sessionId).eq("employee_id", employeeId).neq("seat_no", seatNo);
  if (freed.error) { if (notMigrated(freed.error)) throw waiting(); databaseError(freed.error); }
  // Whoever sat in this chair makes way (the chair's row is replaced).
  const gone = await client.from("pw_invite_seats").delete().eq("session_id", sessionId).eq("seat_no", seatNo).neq("employee_id", employeeId);
  if (gone.error) databaseError(gone.error);
  const { error } = await client.from("pw_invite_seats").upsert({ session_id: sessionId, seat_no: seatNo, employee_id: employeeId, role, updated_at: new Date().toISOString() }, { onConflict: "session_id,seat_no" });
  if (error) databaseError(error);
  return seatPlan(sessionId);
}

/** "Bagi otomatis": seats everyone who has no chair in the lowest free chairs, BOD first, then Executive Office, then by name. Chairs already set stay. */
export async function autoSeat(sessionId: string): Promise<SeatPlan> {
  await inviteSession(sessionId);
  const [existing, candidates] = await Promise.all([seatRows(sessionId), seatCandidates(sessionId)]);
  if (existing === null) throw waiting();
  const added = autoSeats(candidates, existing);
  if (added.length) {
    const { error } = await createPrivilegedClient().from("pw_invite_seats").insert(added.map(item => ({ session_id: sessionId, seat_no: item.seatNo, employee_id: item.employeeId, role: item.role })));
    if (error) databaseError(error);
  }
  return seatPlan(sessionId);
}

/** Empties the session's whole plan. */
export async function clearSeats(sessionId: string): Promise<SeatPlan> {
  await inviteSession(sessionId);
  const { error } = await createPrivilegedClient().from("pw_invite_seats").delete().eq("session_id", sessionId);
  if (error) { if (notMigrated(error)) throw waiting(); databaseError(error); }
  return seatPlan(sessionId);
}
