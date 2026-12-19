import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PageHeader } from "@/components/console";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { OperasiAdmin } from "@/components/admin/wam-acara/operasi/OperasiAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { requireAdminPage } from "@/lib/server/admin-session";
import { isSupabaseConfigured } from "@/lib/server/config";

export const dynamic = "force-dynamic";
export const metadata = { title: `Moderasi & Acara · ${WAM_EVENT_ADMIN_LABEL}` };

export default async function OperasiAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  return <WamAcaraFrame current="operasi">
    <PageHeader crumbs={wamAcaraCrumbs("operasi")} title="Moderasi & Acara" subtitle="Moderasi posting Momen dan komentar, kontrol ranking & Award Night, WAM Wrapped, Kru Intern, dan rekap Jejak Karbon." />
    <OperasiAdmin />
  </WamAcaraFrame>;
}
