import { notFound } from "next/navigation";
import { ConsoleShell } from "@/components/console";
import { PraWamInvitations } from "@/components/admin/wam/PraWamInvitations";
import { countAnswers, overviewTotals, type InviteOverview, type InviteOverviewSession, type InvitePerson } from "@/lib/pra-wam/invitation-admin";
import admin from "@/components/admin/admin.module.css";

export const dynamic = "force-dynamic";

/* Layout check for Admin Pra WAM → Undangan with made-up data, without signing in (?kosong=1: no invitation session yet, ?migrasi=1: before the migration). */
const names: [string, string][] = [
  ["Ayu Lestari", "Accounting"], ["Budi Santoso", "Accounting"], ["Citra Dewi", "Accounting"],
  ["Dimas Pratama", "Sales & Marketing"], ["Eka Putri", "Sales & Marketing"], ["Fajar Nugroho", "Sales & Marketing"], ["Gita Maharani", "Sales & Marketing"],
  ["Hendra Wijaya", "Strategic Sourcing"], ["Indah Permata", "Strategic Sourcing"], ["Joko Susilo", "Strategic Sourcing"],
];
const person = (index: number, status: InvitePerson["status"]): InvitePerson => ({ id: `p${index}`, name: names[index][0], department: names[index][1], status });
const session = (id: string, title: string, startsAt: string | null, endsAt: string | null, people: InvitePerson[], status: InviteOverviewSession["status"] = "terbit"): InviteOverviewSession =>
  ({ id, title, startsAt, endsAt, place: startsAt ? "Vasuki" : "", status, people, counts: countAnswers(people) });

export default async function DevInvitationsAdminPage({ searchParams }: { searchParams: Promise<{ kosong?: string; migrasi?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const query = await searchParams;
  const sessions = query.kosong || query.migrasi ? [] : [
    session("s1", "Accounting × BOD", "2026-12-16T06:30:00Z", "2026-12-16T08:30:00Z", [person(0, "hadir"), person(1, "izin"), person(2, null)]),
    session("s2", "Sales & Marketing × BOD", "2026-12-16T02:30:00Z", "2026-12-16T04:30:00Z", [person(3, "hadir"), person(4, "hadir"), person(5, null), person(6, null)]),
    session("s3", "Strategic Sourcing × BOD", "2026-12-16T08:30:00Z", "2026-12-16T10:30:00Z", [person(7, null), person(8, null), person(9, null)]),
    session("s4", "Executive Office × BOD", null, null, [], "draf"),
  ];
  const overview: InviteOverview = { migrated: !query.migrasi, sessions, totals: overviewTotals(sessions) };
  return <ConsoleShell theme="admin" area="Admin Pra WAM" storageKey="dev-undangan" className={admin.shell} person={{ name: "Panitia Contoh", sub: "Werkudara" }}
    groups={[{ label: "Untuk peserta", items: [{ key: "undangan", label: "Undangan", href: "/dev-preview/admin-undangan" }] }]} current="undangan" pageTitle="Undangan">
    <PraWamInvitations overview={overview} migration="202612140001_wam_invitation.sql" crumbs={[{ label: "Admin Pra WAM", href: "/dev-preview/admin-undangan" }, { label: "Untuk peserta" }, { label: "Undangan" }]} title="Undangan" />
  </ConsoleShell>;
}
