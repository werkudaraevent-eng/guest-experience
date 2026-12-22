import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PageHeader } from "@/components/console";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { PesertaMbtiAdmin } from "@/components/admin/wam-acara/peserta/PesertaMbtiAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { loadAdminParticipants } from "@/lib/server/main-wam/admin-participants";
import { requireAdminPage } from "@/lib/server/admin-session";
import { isSupabaseConfigured } from "@/lib/server/config";

export const dynamic = "force-dynamic";
export const metadata = { title: `Peserta & MBTI · ${WAM_EVENT_ADMIN_LABEL}` };

export default async function PesertaMbtiAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const rows = await loadAdminParticipants();
  return <WamAcaraFrame current="peserta">
    <PageHeader crumbs={wamAcaraCrumbs("peserta")} title="Peserta & MBTI" subtitle="Profil lengkap peserta, tipe MBTI, dan jawaban kuesioner Pra WAM (info untuk Admin dan BOD)." />
    <PesertaMbtiAdmin initial={rows} />
  </WamAcaraFrame>;
}
