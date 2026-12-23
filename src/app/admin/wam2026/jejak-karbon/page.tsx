import { Suspense } from "react";
import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { PageHeader } from "@/components/console";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { KarbonAdmin, KarbonSkeleton } from "@/components/admin/wam-acara/karbon/KarbonAdmin";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { requireAdminPage } from "@/lib/server/admin-session";
import { isSupabaseConfigured } from "@/lib/server/config";
import { loadCarbonAdmin } from "@/lib/server/main-wam/admin/carbon";

export const dynamic = "force-dynamic";
export const metadata = { title: `Jejak karbon · ${WAM_EVENT_ADMIN_LABEL}` };

/** The cards, read after the frame and the title are on screen (the skeleton meanwhile). The loader never throws. */
async function KarbonContent() {
  return <KarbonAdmin data={await loadCarbonAdmin()} />;
}

/** Admin WAM 2026 → Jejak karbon: the event's footprint, each leg, how many filled in, the factors. Read-only. */
export default async function JejakKarbonAdminPage() {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  return <WamAcaraFrame current="karbon">
    <PageHeader crumbs={wamAcaraCrumbs("karbon")} title="Jejak karbon" subtitle="Perkiraan emisi acara dari peserta, kamar, perjalanan, dan jadwal makan, serta berapa peserta sudah mengisi." />
    <Suspense fallback={<KarbonSkeleton />}><KarbonContent /></Suspense>
  </WamAcaraFrame>;
}
