import { notFound } from "next/navigation";
import { ConsoleShell } from "@/components/console";
import { PraWamSeating, type SeatSessionTab } from "@/components/admin/wam/PraWamSeating";
import type { SeatCandidate, SeatRole, SeatPlan } from "@/lib/pra-wam/invitation-seating";
import admin from "@/components/admin/admin.module.css";
import { FakeSeating } from "./FakeSeating";

export const dynamic = "force-dynamic";

/* Layout check for Admin WAM → Denah duduk with made-up data and an in-memory "server", without signing in
   (?kosong=1: nobody seated yet, ?migrasi=1: before the migration). */
const NAMES: [string, string, SeatRole][] = [
  ["Pak Bagus", "BOD", "bod"], ["Pak Fadli", "BOD", "bod"], ["Chief of Staff", "Corporate", "eo"],
  ["Ayu Lestari", "Sales & Marketing", "peserta"], ["Budi Santoso", "Sales & Marketing", "peserta"], ["Citra Dewi", "Sales & Marketing", "peserta"], ["Dimas Pratama", "Sales & Marketing", "peserta"],
  ["Eka Putri", "Sales & Marketing", "peserta"], ["Fajar Nugroho", "Sales & Marketing", "peserta"], ["Gita Maharani", "Sales & Marketing", "peserta"], ["Hendra Wijaya", "Sales & Marketing", "peserta"],
  ["Indah Permata", "Sales & Marketing", "peserta"], ["Joko Susilo", "Sales & Marketing", "peserta"], ["Kartika Sari", "Sales & Marketing", "peserta"],
];
const candidates: SeatCandidate[] = NAMES.map(([name, department, suggested], index): SeatCandidate => ({ id: `p${index}`, name, department, suggested }));

export default async function DevSeatingAdminPage({ searchParams }: { searchParams: Promise<{ kosong?: string; migrasi?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const query = await searchParams;
  const session = { id: "s2", title: "Sales & Marketing × BOD", startsAt: "2026-12-16T03:00:00Z", endsAt: "2026-12-16T04:00:00Z", place: "Vasuki" };
  const plan: SeatPlan = {
    migrated: !query.migrasi, session, candidates,
    seats: query.kosong || query.migrasi ? [] : [
      { seatNo: 0, employeeId: "p0", role: "bod" }, { seatNo: 1, employeeId: "p1", role: "bod" }, { seatNo: 2, employeeId: "p2", role: "eo" },
      { seatNo: 3, employeeId: "p3", role: "hod" }, { seatNo: 4, employeeId: "p4", role: "sekretaris" }, { seatNo: 5, employeeId: "p5", role: "peserta" },
    ],
  };
  const tabs: SeatSessionTab[] = [
    { id: "s1", title: "Accounting × BOD", startsAt: "2026-12-16T06:30:00Z", endsAt: "2026-12-16T07:30:00Z", place: "Vasuki", status: "terbit", people: 6, seated: 6, href: "#" },
    { id: "s2", title: session.title, startsAt: session.startsAt, endsAt: session.endsAt, place: "Vasuki", status: "terbit", people: candidates.length, seated: plan.seats.length, href: "#" },
    { id: "s3", title: "Strategic Sourcing × BOD", startsAt: null, endsAt: null, place: "", status: "draf", people: 5, seated: 0, href: "#" },
  ];
  return <ConsoleShell theme="admin" area="Admin Pra WAM" storageKey="dev-denah" className={admin.shell} person={{ name: "Panitia Contoh", sub: "Werkudara" }}
    groups={[{ label: "Untuk peserta", items: [{ key: "denah", label: "Denah duduk", href: "/dev-preview/admin-denah" }] }]} current="denah" pageTitle="Denah duduk">
    <FakeSeating plan={plan} tabs={tabs} inviteMigration="202612140001_wam_invitation.sql" seatMigration="202612150001_wam_invite_seats.sql" crumbs={[{ label: "Admin Pra WAM", href: "/dev-preview/admin-denah" }, { label: "Untuk peserta" }, { label: "Denah duduk" }]} />
  </ConsoleShell>;
}
