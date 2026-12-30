import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PageHeader } from "@/components/console";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { KirimanAdmin } from "@/components/admin/wam-acara/kiriman/KirimanAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { requireAdminPage } from "@/lib/server/admin-session";
import { isSupabaseConfigured } from "@/lib/server/config";
import { loadKiriman } from "@/lib/server/main-wam/kiriman";

export const dynamic = "force-dynamic";
export const metadata = { title: `Kiriman spesial · ${WAM_EVENT_ADMIN_LABEL}` };

export default async function KirimanAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const initial = await loadKiriman().catch(() => null);
  return <WamAcaraFrame current="kiriman">
    <PageHeader crumbs={wamAcaraCrumbs("kiriman")} title="Kiriman spesial" subtitle="Kartu selamat datang di kamar, Undangan Awarding Night, dan WAM 2026 Wrapped: dikirim lewat notifikasi, lalu tampil sebagai kartu khusus di Beranda sampai dibuka." />
    <KirimanAdmin initial={initial} />
  </WamAcaraFrame>;
}
