import "server-only";
import { countAnswers, overviewTotals, type InviteOverview, type InviteOverviewSession, type InvitePerson } from "@/lib/pra-wam/invitation-admin";
import type { RsvpStatus } from "@/lib/pra-wam/invitation";
import { databaseError } from "../http";
import { createPrivilegedClient } from "../supabase/admin";
import { listPeople } from "./appraisal";
import { isInviteColumnMissing } from "./invite-flag";
import { notMigrated } from "./session";

type SessionRow = { id: string; title: string; starts_at: string | null; ends_at: string | null; location: string | null; status: InviteOverviewSession["status"] };

/**
 * Admin WAM → Undangan: every session sent as an invitation, who is in it, and each person's answer.
 * Before migration 202612140001 nothing is listed and `migrated` is false.
 */
export async function inviteOverview(): Promise<InviteOverview> {
  const client = createPrivilegedClient();
  const { data, error } = await client.from("pw_sessions").select("id,title,starts_at,ends_at,location,status").eq("invite", true).order("starts_at", { ascending: true });
  if (error) { if (isInviteColumnMissing(error)) return { migrated: false, sessions: [], totals: { total: 0, hadir: 0, izin: 0, belum: 0 } }; databaseError(error); }
  const rows = (data ?? []) as SessionRow[];
  if (!rows.length) return { migrated: true, sessions: [], totals: { total: 0, hadir: 0, izin: 0, belum: 0 } };
  const ids = rows.map(row => row.id);
  const [people, links, answers] = await Promise.all([
    listPeople(),
    client.from("pw_session_participants").select("session_id,employee_id").in("session_id", ids),
    client.from("pw_invite_rsvps").select("session_id,employee_id,status").in("session_id", ids),
  ]);
  if (links.error) databaseError(links.error);
  // The answers table comes with the same migration; without it nobody has answered yet.
  if (answers.error && !notMigrated(answers.error)) databaseError(answers.error);
  const byId = new Map(people.map(person => [person.id, person]));
  const answerOf = new Map((answers.error ? [] : answers.data ?? []).map(row => [`${row.session_id}:${row.employee_id}`, row.status as RsvpStatus]));
  const sessions = rows.map((row): InviteOverviewSession => {
    const members: InvitePerson[] = (links.data ?? []).filter(link => link.session_id === row.id).map(link => {
      const person = byId.get(link.employee_id as string);
      return { id: link.employee_id as string, name: person?.name ?? "Tanpa nama", department: person?.department ?? "", status: answerOf.get(`${row.id}:${link.employee_id}`) ?? null };
    });
    return { id: row.id, title: row.title, startsAt: row.starts_at, endsAt: row.ends_at, place: row.location ?? "", status: row.status, people: members, counts: countAnswers(members) };
  });
  return { migrated: true, sessions, totals: overviewTotals(sessions) };
}
