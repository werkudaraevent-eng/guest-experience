import { notFound } from "next/navigation";
import { EventConsole } from "@/components/admin/shared/EventFrame";
import { EventSteps, type StepsData } from "@/components/admin/events/EventSteps";
import { eventPreviewLinks } from "../acara/links";
import { createSeedEvent } from "@/lib/seed-event";
import { emptyBrief, type HostingBrief } from "@/lib/hosting-brief";
import { visitSummary } from "@/lib/event-steps";

export const dynamic = "force-dynamic";

const hrefs = { edit: "/dev-preview/editor", brief: "/dev-preview/beo?bagian=brief", sheet: "/dev-preview/beo", invitations: "/dev-preview/undangan", responses: "/dev-preview/rsvp", gallery: "/dev-preview/galeri", feedback: "/dev-preview/acara-langkah" };

/**
 * The event step list (Ringkasan) with sample data, in the real frame. The real page is /admin/acara/<kode>/ringkasan.
 * ?awal=kosong (default) | terisi (ready to send) | terkirim (invitations sent). Nothing is saved.
 */
export default async function StepsPreviewPage({ searchParams }: { searchParams: Promise<{ awal?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { awal } = await searchParams;
  const level = awal === "terkirim" ? 2 : awal === "terisi" ? 1 : 0;
  const event = { ...createSeedEvent(), event_kind: "kunjungan" as const, status: level ? "published" as const : "draft" as const, title: "Presentasi & Training Website WG bersama Vortex Buana Edumedia", venue_name: "Kantor Werkudara", address: "Yogyakarta", invitation_mode: "personal" as const };
  const guests = [{ name: "Budi Hartono", preferred: "Pak Budi", position: "Direktur, Vortex Buana Edumedia", phone: "0812 3456 7890" }, { name: "Sari Dewi", preferred: "", position: "Manajer Program", phone: "" }];
  const brief: HostingBrief = level ? { ...emptyBrief(), host_name: "Rina", host_role: "Business Development", guests, meals: ["snack", "lunch"], meal_places: ["Vasuki"], purpose: "Presentasi website dan sesi pelatihan untuk tim mereka." } : { ...emptyBrief(), guests: [] };
  const invitations = level === 2 ? [{ last_sent_at: "2026-12-10T03:00:00Z" }, { last_sent_at: null }] : level === 1 ? [{ last_sent_at: null }, { last_sent_at: null }] : [];
  const format = (iso: string) => new Date(iso).toLocaleString("id-ID", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Jakarta" });
  const summary = visitSummary({ event, brief, invitations, photos: level === 2 ? 3 : 0 }, format);
  const data: StepsData = {
    summary, when: format(event.starts_at), place: "Kantor Werkudara, Yogyakarta", host: level ? "Rina · Business Development" : "",
    guests: brief.guests.map(guest => ({ name: guest.preferred ? `${guest.name} (${guest.preferred})` : guest.name, detail: [guest.position, guest.phone].filter(Boolean).join(" · ") })),
    meals: level ? "Minuman & snack, Makan siang" : "", mealPlaces: level ? "Vasuki" : "", purpose: brief.purpose,
    invitations: invitations.length, sent: invitations.filter(item => item.last_sent_at).length, photos: level === 2 ? 3 : 0, hrefs,
  };
  return <EventConsole event={event} current="summary" phase={undefined} person={{ name: "Contoh Dewi Lestari", role: "admin" }} previewLinks={{ ...eventPreviewLinks, pages: { ...eventPreviewLinks.pages, summary: "/dev-preview/acara-langkah" } }}>
    <EventSteps key={awal} data={data} />
  </EventConsole>;
}
