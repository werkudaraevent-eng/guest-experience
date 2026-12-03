import { notFound } from "next/navigation";
import { getAdminEvent, resolveEventRef } from "@/lib/server/events";
import { listRsvps, rsvpSourceReady } from "@/lib/server/responses";
import { listInvitations } from "@/lib/server/invitations";
import { isSupabaseConfigured } from "@/lib/server/config";
import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { EventFrame } from "@/components/admin/shared/EventFrame";
import { ResponsesView } from "@/components/admin/responses/ResponseViews";
import { requireAdminPage, requireEventPage } from "@/lib/server/admin-session";

export const dynamic = "force-dynamic";

export default async function ResponsesPage({ params, searchParams }: { params: Promise<{ ref: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const id = await resolveEventRef((await params).ref);
  if (!id) notFound();
  await requireEventPage(id);
  const event = await getAdminEvent(id);
  if (!event) notFound();
  const search = await searchParams;
  const single = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
  const attendance = single(search.attendance) === "yes" || single(search.attendance) === "no" ? single(search.attendance) as "yes" | "no" : undefined;
  const q = single(search.q).trim().slice(0, 100);
  // "Tambah jawaban" may tie an answer to a guest on the invitation list who has not answered yet.
  const [responses, canAdd, invited] = await Promise.all([
    listRsvps(id, { page: Number(single(search.page)) || 1, attendance, q: q || undefined }),
    rsvpSourceReady(),
    event.invitation_mode === "personal" ? listInvitations(id).then(list => list.invitations) : Promise.resolve([]),
  ]);
  const guests = invited.filter(guest => guest.active && !guest.rsvp).map(guest => ({ id: guest.id, name: guest.name })).sort((a, b) => a.name.localeCompare(b.name, "id"));
  return <EventFrame event={event} current="responses">
    <ResponsesView eventId={id} initial={responses} initialFilters={{ attendance: attendance ?? "", q }} guests={guests} canAdd={canAdd} openAdd={single(search.tambah) === "1"} />
  </EventFrame>;
}
