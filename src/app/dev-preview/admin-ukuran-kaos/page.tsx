import { notFound } from "next/navigation";
import { ConsoleShell } from "@/components/console";
import { PraWamShirts } from "@/components/admin/wam/PraWamShirts";
import { buildShirtOverview, type ShirtPerson, type ShirtWindow } from "@/lib/pra-wam/shirt-size";
import admin from "@/components/admin/admin.module.css";

export const dynamic = "force-dynamic";

/* Layout check for Admin Pra WAM → Ukuran kaos with made-up people, without signing in (?migrasi=1: before the migration). */
const names: [string, string, string | null][] = [
  ["Ayu Lestari", "Accounting", "S"], ["Budi Santoso", "Accounting", "L"], ["Citra Dewi", "Accounting", null],
  ["Dimas Pratama", "Sales & Marketing", "L"], ["Eka Putri", "Sales & Marketing", "M"], ["Fajar Nugroho", "Sales & Marketing", "XL"], ["Gita Maharani", "Sales & Marketing", "S"],
  ["Hendra Wijaya", "Strategic Sourcing", "XXL"], ["Indah Permata", "Strategic Sourcing", "M"], ["Joko Susilo", "Strategic Sourcing", null],
  ["Kartika Sari", "Finance", "M"], ["Lukman Hakim", "Finance", "L"], ["Maya Anggraini", "Finance", "XS"], ["Nanda Prakoso", "Finance", "M"],
];

export default async function DevShirtsAdminPage({ searchParams }: { searchParams: Promise<{ migrasi?: string; jendela?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const query = await searchParams;
  const now = new Date();
  // ?jendela=mati|belum|buka|tutup shows each state of the Pemilihan card.
  const hour = 3600_000;
  const window: ShirtWindow = query.jendela === "buka" ? { enabled: true, opensAt: new Date(now.getTime() - 2 * hour).toISOString(), closesAt: new Date(now.getTime() + 72 * hour).toISOString() }
    : query.jendela === "belum" ? { enabled: true, opensAt: new Date(now.getTime() + 48 * hour).toISOString(), closesAt: null }
    : query.jendela === "tutup" ? { enabled: true, opensAt: null, closesAt: new Date(now.getTime() - 5 * hour).toISOString() }
    : { enabled: false, opensAt: null, closesAt: null };
  const people: ShirtPerson[] = names.map(([name, department, size], index) => ({ id: `p${index}`, name, department, size: query.migrasi ? null : size }));
  return <ConsoleShell theme="admin" area="Admin Pra WAM" storageKey="dev-ukuran-kaos" className={admin.shell} person={{ name: "Panitia Contoh", sub: "Werkudara" }}
    groups={[{ label: "Untuk peserta", items: [{ key: "kaos", label: "Ukuran kaos", href: "/dev-preview/admin-ukuran-kaos" }] }]} current="kaos" pageTitle="Ukuran kaos">
    <PraWamShirts overview={buildShirtOverview(people, !query.migrasi)} window={window} nowIso={now.toISOString()} windowUrl="/dev-preview/admin-ukuran-kaos/simpan" migration="202612170001_wam_shirt_size.sql"
      crumbs={[{ label: "Admin Pra WAM", href: "/dev-preview/admin-ukuran-kaos" }, { label: "Untuk peserta" }, { label: "Ukuran kaos" }]} exportHref="#" />
  </ConsoleShell>;
}
