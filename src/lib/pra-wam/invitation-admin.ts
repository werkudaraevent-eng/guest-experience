import type { RsvpStatus } from "./invitation";

/*
 * Admin WAM → Undangan (14 Des 2026): who answered each ITAMxBOD invitation. Pure helpers; the read
 * is src/lib/server/pra-wam/invitation-admin.ts.
 */

export type InvitePerson = { id: string; name: string; department: string; status: RsvpStatus | null };
export type InviteCounts = { total: number; hadir: number; izin: number; belum: number };
export type InviteOverviewSession = {
  id: string; title: string; startsAt: string | null; endsAt: string | null; place: string;
  /** A draft or cancelled session is listed too, but shows no invitation to anyone. */
  status: "draf" | "terbit" | "batal";
  people: InvitePerson[]; counts: InviteCounts;
};
export type InviteOverview = { migrated: boolean; sessions: InviteOverviewSession[]; totals: InviteCounts };

export const countAnswers = (people: readonly Pick<InvitePerson, "status">[]): InviteCounts => ({
  total: people.length,
  hadir: people.filter(person => person.status === "hadir").length,
  izin: people.filter(person => person.status === "izin").length,
  belum: people.filter(person => !person.status).length,
});

/** The numbers of every session that is live (published); drafts and cancelled ones are not invited. */
export const overviewTotals = (sessions: readonly Pick<InviteOverviewSession, "status" | "counts">[]): InviteCounts => sessions.filter(session => session.status === "terbit")
  .reduce<InviteCounts>((sum, session) => ({ total: sum.total + session.counts.total, hadir: sum.hadir + session.counts.hadir, izin: sum.izin + session.counts.izin, belum: sum.belum + session.counts.belum }), { total: 0, hadir: 0, izin: 0, belum: 0 });

/** The people of a session by answer, each list by name. */
export function peopleByAnswer(people: readonly InvitePerson[]): Record<"hadir" | "izin" | "belum", InvitePerson[]> {
  const sorted = [...people].sort((a, b) => a.name.localeCompare(b.name, "id"));
  return { hadir: sorted.filter(person => person.status === "hadir"), izin: sorted.filter(person => person.status === "izin"), belum: sorted.filter(person => !person.status) };
}
