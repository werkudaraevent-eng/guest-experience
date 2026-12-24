import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PageHeader } from "@/components/console";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { MejaAwardAdmin } from "@/components/admin/wam-acara/meja-award/MejaAwardAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { requireAdminPage } from "@/lib/server/admin-session";
import { isSupabaseConfigured } from "@/lib/server/config";
import { loadAwardAdmin } from "@/lib/server/main-wam/meja-award";

export const dynamic = "force-dynamic";
export const metadata = { title: `Meja Award Night · ${WAM_EVENT_ADMIN_LABEL}` };

export default async function MejaAwardAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const initial = await loadAwardAdmin().catch(() => null);
  return <WamAcaraFrame current="meja">
    <PageHeader crumbs={wamAcaraCrumbs("meja")} title="Meja Award Night" subtitle="Meja bundar 4 sampai 5 tamu: BOD di meja dekat panggung, tiap kelompok di meja yang berdekatan. Peserta melihat meja dan kursinya di Detail sesi Award Night." />
    <MejaAwardAdmin initial={initial} />
  </WamAcaraFrame>;
}
