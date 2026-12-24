import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { KelompokAdmin } from "@/components/admin/wam-acara/kelompok/KelompokAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { adminPeople } from "@/lib/server/main-wam/admin/common";
import { adminGroups } from "@/lib/server/main-wam/admin/groups";
import { adminTeamPhotos } from "@/lib/server/main-wam/kelompok-foto";

export const dynamic = "force-dynamic";
export const metadata = { title: `Kelompok · ${WAM_EVENT_ADMIN_LABEL}` };

/** Admin WAM 2026 → Kelompok: the kelompok, their names and koordinator, and who moves where (KONTRAK 49). */
export default async function KelompokAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const [{ data: groups, migrated }, people, photos] = await Promise.all([adminGroups(), adminPeople(), adminTeamPhotos()]);
  return <WamAcaraFrame current="kelompok">
    <KelompokAdmin initial={{ groups, people, migrated, photos }} crumbs={wamAcaraCrumbs("kelompok")} />
  </WamAcaraFrame>;
}
