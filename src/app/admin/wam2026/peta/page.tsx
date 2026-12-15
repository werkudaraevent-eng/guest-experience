import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { PetaAdmin } from "@/components/admin/wam-acara/peta/PetaAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { adminPeta } from "@/lib/server/main-wam/peta/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: `Peta sekitar hotel · ${WAM_EVENT_ADMIN_LABEL}` };

/** Admin WAM 2026 → Peta sekitar hotel: the places of the map, the event's centre point and where the data comes from. */
export default async function PetaAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const board = await adminPeta();
  return <WamAcaraFrame current="peta">
    <PetaAdmin initial={board} crumbs={wamAcaraCrumbs("peta")} />
  </WamAcaraFrame>;
}
