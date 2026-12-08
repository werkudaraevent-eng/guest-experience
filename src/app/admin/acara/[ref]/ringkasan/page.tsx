import { notFound, redirect } from "next/navigation";
import { AdminShell, SetupNotice } from "@/components/admin/shared/AdminShell";
import { EventFrame } from "@/components/admin/shared/EventFrame";
import { EventSteps, type StepsData } from "@/components/admin/events/EventSteps";
import { adminEventPath } from "@/lib/routes";
import { briefMealLabels } from "@/lib/hosting-brief";
import { visitSummary } from "@/lib/event-steps";
import { formatDateTime } from "@/lib/format";
import { loadBeo } from "@/lib/server/beo";
import { getAdminEvent, resolveEventRef } from "@/lib/server/events";
import { isSupabaseConfigured } from "@/lib/server/config";
import { readyPhotoCount } from "@/lib/server/gallery";
import { listInvitations } from "@/lib/server/invitations";
import { requireAdminPage, requireEventPage } from "@/lib/server/admin-session";

export const dynamic = "force-dynamic";

/** An event's step list (8 Dec 2026). Only a visit has one so far; the other kinds go on to their editor. */
export default async function EventSummaryPage({ params }: { params: Promise<{ ref: string }> }) {
  await requireAdminPage();
  if (!isSupabaseConfigured()) return <AdminShell><SetupNotice /></AdminShell>;
  const id = await resolveEventRef((await params).ref);
  if (!id) notFound();
  await requireEventPage(id);
  const event = await getAdminEvent(id);
  if (!event) notFound();
  if (event.event_kind !== "kunjungan") redirect(adminEventPath(event, "edit"));
  const [beo, invitations, photos] = await Promise.all([loadBeo(id), listInvitations(id).catch(() => ({ invitations: [] })), readyPhotoCount(id).catch(() => 0)]);
  if (!beo) notFound();
  const brief = beo.brief.brief;
  const format = (iso: string) => formatDateTime(iso, event.timezone);
  const summary = visitSummary({ event, brief, invitations: invitations.invitations, photos }, format);
  const data: StepsData = {
    summary, when: format(event.starts_at), place: [event.venue_name, event.address].filter(part => part.trim()).join(", "),
    host: [brief.host_name, brief.host_role].filter(part => part.trim()).join(" · "),
    guests: brief.guests.filter(guest => guest.name.trim()).map(guest => ({ name: guest.preferred.trim() ? `${guest.name} (${guest.preferred})` : guest.name, detail: [guest.position, guest.phone].filter(part => part.trim()).join(" · ") })),
    meals: brief.meals.map(meal => briefMealLabels[meal]).join(", "), mealPlaces: brief.meal_places.join(", "), purpose: brief.purpose,
    invitations: invitations.invitations.length, sent: invitations.invitations.filter(item => item.last_sent_at).length, photos,
    hrefs: {
      edit: adminEventPath(event, "edit"), brief: adminEventPath(event, "beo", { bagian: "brief" }), sheet: adminEventPath(event, "beo"), invitations: adminEventPath(event, "invitations"),
      responses: adminEventPath(event, "responses"), gallery: adminEventPath(event, "gallery"), feedback: adminEventPath(event, "feedback"),
    },
  };
  return <EventFrame event={event} current="summary"><EventSteps data={data} /></EventFrame>;
}
