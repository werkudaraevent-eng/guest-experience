import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PemantauAdmin } from "@/components/admin/wam-acara/pemantau/PemantauAdmin";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { PageHeader } from "@/components/console";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { requireAdminPage } from "@/lib/server/admin-session";
import { isSupabaseConfigured } from "@/lib/server/config";
import { loadPemantau } from "@/lib/server/main-wam/admin/pemantau";

export const dynamic = "force-dynamic";
export const metadata = { title: `Pemantau · ${WAM_EVENT_ADMIN_LABEL}` };

/** Admin WAM 2026 → Pemantau: the points of every person with their detail, and everything people sent. */
export default async function PemantauAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const initial = await loadPemantau().catch(cause => { console.error("main-wam: pemantau", cause); return null; });
  return <WamAcaraFrame current="pemantau" wide>
    <PageHeader crumbs={wamAcaraCrumbs("pemantau")} title="Pemantau" subtitle="Poin tiap peserta dan semua konten yang mereka kirim." />
    <PemantauAdmin initial={initial} />
  </WamAcaraFrame>;
}
