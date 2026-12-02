import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { PhotographersAdmin } from "@/components/admin/wam-acara/fotografer/PhotographersAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { adminFotografer } from "@/lib/server/main-wam/fotografer/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: `Fotografer · ${WAM_EVENT_ADMIN_LABEL}` };

/** Admin WAM 2026 → Fotografer: outside photographers, their private upload links, and what they uploaded (shown in the app's Galeri). */
export default async function PhotographersAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const board = await adminFotografer();
  return <WamAcaraFrame current="fotografer">
    <PhotographersAdmin initial={board} crumbs={wamAcaraCrumbs("fotografer")} />
  </WamAcaraFrame>;
}
