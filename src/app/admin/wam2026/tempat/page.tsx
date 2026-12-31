import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { VenuesAdmin } from "@/components/admin/wam-acara/tempat/VenuesAdmin";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { PageHeader } from "@/components/console";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { requireAdminPage } from "@/lib/server/admin-session";
import { isSupabaseConfigured } from "@/lib/server/config";
import { adminVenues } from "@/lib/server/main-wam/admin/tempat";

export const dynamic = "force-dynamic";
export const metadata = { title: `Tempat dan hotel · ${WAM_EVENT_ADMIN_LABEL}` };

/** Admin WAM 2026 → Tempat dan hotel: the venues' texts, photos and whether they show, and the hotel's own page. */
export default async function VenuesAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const board = await adminVenues();
  return <WamAcaraFrame current="tempat">
    <PageHeader crumbs={wamAcaraCrumbs("tempat")} title="Tempat dan hotel" subtitle="Cerita tiap tempat di Agenda dan Sekitar hotel, serta isi halaman Info hotel." />
    <VenuesAdmin initial={board} />
  </WamAcaraFrame>;
}
