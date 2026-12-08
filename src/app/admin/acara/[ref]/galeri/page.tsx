import { notFound } from "next/navigation";
import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { EventFrame } from "@/components/admin/shared/EventFrame";
import { GalleryManager } from "@/components/admin/gallery/GalleryManager";
import { galleryReadiness, guestsSeeGallery, listAdminPhotos, tvEnabledFor } from "@/lib/server/gallery";
import { listLinks } from "@/lib/server/gallery-links";
import { getAdminEvent, resolveEventRef } from "@/lib/server/events";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage, requireEventPage } from "@/lib/server/admin-session";

export const dynamic = "force-dynamic";

export default async function GalleryPage({ params }: { params: Promise<{ ref: string }> }) {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const id = await resolveEventRef((await params).ref);
  if (!id) notFound();
  await requireEventPage(id);
  const event = await getAdminEvent(id);
  if (!event) notFound();
  const readiness = await galleryReadiness(id);
  const photos = readiness.configured && readiness.migrated ? await listAdminPhotos(id) : [];
  const linkList = readiness.configured ? await listLinks(id).catch(() => ({ links: [], migrated: false })) : { links: [], migrated: false };
  const [guestsSee, tvOn] = await Promise.all([guestsSeeGallery(id), tvEnabledFor(id)]);
  return <EventFrame event={event} current="gallery">
    <GalleryManager event={event} initial={photos} configured={readiness.configured} migrated={readiness.migrated} links={linkList.links} linksMigrated={linkList.migrated} guestsSee={guestsSee} tvOn={tvOn} />
  </EventFrame>;
}
