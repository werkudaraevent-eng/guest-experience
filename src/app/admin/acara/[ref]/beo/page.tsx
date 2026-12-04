import { notFound } from "next/navigation";
import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { EventFrame } from "@/components/admin/shared/EventFrame";
import { BeoView } from "@/components/admin/beo/BeoView";
import { loadBeo, mealPlaceOptions } from "@/lib/server/beo";
import { getAdminEvent, resolveEventRef } from "@/lib/server/events";
import { isSupabaseConfigured } from "@/lib/server/config";
import { requireAdminPage, requireEventPage } from "@/lib/server/admin-session";

export const dynamic = "force-dynamic";

export default async function BeoPage({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<{ bagian?: string }> }) {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const id = await resolveEventRef((await params).ref);
  if (!id) notFound();
  await requireEventPage(id);
  const event = await getAdminEvent(id);
  if (!event) notFound();
  const [data, places] = await Promise.all([loadBeo(id), mealPlaceOptions()]);
  if (!data) notFound();
  return <EventFrame event={event} current="beo">
    <BeoView event={event} summary={data.summary} initial={data.state} revisions={data.revisions} migrated={data.migrated} brief={data.brief} places={places} startTab={(await searchParams).bagian === "brief" ? "brief" : "sheet"} />
  </EventFrame>;
}
