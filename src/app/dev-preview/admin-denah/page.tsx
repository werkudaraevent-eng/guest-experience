import { notFound } from "next/navigation";
import { ConsoleShell } from "@/components/console";
import { PraWamSeating, type SeatSessionTab } from "@/components/admin/wam/PraWamSeating";
import type { SeatCandidate, SeatPlan } from "@/lib/pra-wam/invitation-seating";
import admin from "@/components/admin/admin.module.css";
import { FakeSeating } from "./FakeSeating";

export const dynamic = "force-dynamic";

/* Layout check for Admin WAM → Denah duduk with made-up data and an in-memory "server", without signing in
   (?kosong=1: nobody seated yet, ?migrasi=1: before the migration). */
const NAMES: [string, string, boolean][] = [
  ["Pak Bagus", "BOD", true], ["Pak Fadli", "BOD", true], ["Chief of Staff", "Corporate", true],
  ["Ayu Lestari", "Sales & Marketing", false], ["Budi Santoso", "Sales & Marketing", false], ["Citra Dewi", "Sales & Marketing", false], ["Dimas Pratama", "Sales & Marketing", false],
  ["Eka Putri", "Sales & Marketing", false], ["Fajar Nugroho", "Sales & Marketing", false], ["Gita Maharani", "Sales & Marketing", false], ["Hendra Wijaya", "Sales & Marketing", false],
  ["Indah Permata", "Sales & Marketing", false], ["Joko Susilo", "Sales & Marketing", false], ["Kartika Sari", "Sales & Marketing", false],
];
const candidates: SeatCandidate[] = NAMES.map(([name, department, host], index) => ({ id: `p${index}`, name, department, host }));

export default async function DevSeatingAdminPage({ searchParams }: { searchParams: Promise<{ kosong?: string; migrasi?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const query = await searchParams;
  const session = { id: "s2", title: "Sales & Marketing × BOD", startsAt: "2026-12-16T03:00:00Z", endsAt: "2026-12-16T04:00:00Z", place: "Vasuki" };
  const plan: SeatPlan = {
    migrated: !query.migrasi, session, candidates,
    seats: query.kosong || query.migrasi ? [] : [
      { seatNo: 0, employeeId: "p0", role: "tuan_rumah" }, { seatNo: 1, employeeId: "p1", role: "tuan_rumah" }, { seatNo: 2, employeeId: "p2", role: "tuan_rumah" },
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
