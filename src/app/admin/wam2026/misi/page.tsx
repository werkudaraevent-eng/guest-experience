import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PageHeader } from "@/components/console";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { MissionsAdmin } from "@/components/admin/wam-acara/misi/MissionsAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { instanGapMinutes } from "@/lib/main-wam/momen/filters";
import { adminMisi } from "@/lib/server/main-wam/misi/admin";
import { readPointRules } from "@/lib/server/main-wam/poin";
import { mainWamSettingsState } from "@/lib/server/main-wam/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: `Misi · ${WAM_EVENT_ADMIN_LABEL}` };

/** Admin WAM 2026 → Misi: missions and their points, the proofs people sent, the Peringkat and the settings (with Aturan poin). */
export default async function MissionsAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const [data, pointRules, settings] = await Promise.all([adminMisi(), readPointRules(), mainWamSettingsState()]);
  return <WamAcaraFrame current="misi">
    <PageHeader crumbs={wamAcaraCrumbs("misi")} title="Misi" subtitle="Misi foto, check-in lokasi, dan sesi; poin, bukti dari peserta, dan Peringkat. Nyalakan modul Misi di Pengaturan." />
    <MissionsAdmin initial={data} pointRules={pointRules} instanGap={instanGapMinutes(settings.moduleConfig)} />
  </WamAcaraFrame>;
}
