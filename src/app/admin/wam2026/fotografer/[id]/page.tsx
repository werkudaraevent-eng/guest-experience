import { notFound } from "next/navigation";
import { z } from "zod";
import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { WamAcaraFrame } from "@/components/admin/wam-acara/WamAcaraFrame";
import { PhotographerDetail } from "@/components/admin/wam-acara/fotografer/PhotographerDetail";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { WAM_EVENT_ADMIN_LABEL } from "@/lib/admin-access";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage } from "@/lib/server/admin-session";
import { adminFotografer, adminPhotos } from "@/lib/server/main-wam/fotografer/admin";

export const dynamic = "force-dynamic";
export const metadata = { title: `Fotografer · ${WAM_EVENT_ADMIN_LABEL}` };

/** One photographer: their albums and a grid of their photos to hide, show or delete. */
export default async function PhotographerAdminPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const parsed = z.uuid().safeParse((await params).id);
  if (!parsed.success) notFound();
  const board = await adminFotografer();
  const photographer = board.photographers.find(item => item.id === parsed.data);
  if (!photographer) notFound();
  const page = await adminPhotos(photographer.id, {});
  return <WamAcaraFrame current="fotografer">
    <PhotographerDetail initial={{ photographer, page }} crumbs={wamAcaraCrumbs("fotografer", photographer.name)} />
  </WamAcaraFrame>;
}
