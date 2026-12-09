import { notFound } from "next/navigation";
import { EventConsole } from "@/components/admin/shared/EventFrame";
import { EventSteps, type StepsData } from "@/components/admin/events/EventSteps";
import { EventEditor } from "@/components/admin/editor/EventEditor";
import { DeleteEvent } from "@/components/admin/events/DeleteEvent";
import { ResponsesView, FeedbackView } from "@/components/admin/responses/ResponseViews";
import { InvitationManager } from "@/components/admin/invitations/InvitationManager";
import { PublicLinkCard } from "@/components/admin/invitations/PublicLinkCard";
import { BeoView } from "@/components/admin/beo/BeoView";
import { GalleryManager } from "@/components/admin/gallery/GalleryManager";
import { emptyBrief, type HostingBrief } from "@/lib/hosting-brief";
import { visitSummary } from "@/lib/event-steps";
import { beoSummary, emptyBeo } from "@/lib/beo";
import { createSeedEvent } from "@/lib/seed-event";
import { templateOf } from "@/lib/event-templates";
import { PLAN_SPOTS } from "@/lib/pra-wam/floor-plan";
import type { GalleryPhoto } from "@/lib/gallery";
import type { EventInvitation } from "@/lib/server/invitations";
import type { EventRecord, RsvpRecord } from "@/lib/types";
import DevEventListPage from "../acara/page";

export const dynamic = "force-dynamic";

/**
 * One sample office visit through every page of its menu, in the real frame and real components, for
 * showing the flow without a deploy (it is also what the standalone HTML for the team is cut from).
 * ?halaman=semua|ringkasan|halaman|tamu|tautan|persiapan|foto|survei, and ?awal=kosong|terisi|terkirim for Ringkasan.
 * Nothing is saved from here.
 */
const page = (name: string, extra = "") => `/dev-preview/demo-acara?halaman=${name}${extra}`;
const links = {
  home: page("semua"),
  pages: { summary: page("ringkasan"), edit: page("halaman"), responses: page("tamu"), invitations: page("tautan"), beo: page("persiapan"), gallery: page("foto"), feedback: page("survei") },
};
const person = { name: "Contoh Dewi Lestari", role: "admin" as const };
const NOW = "2026-12-08T03:00:00Z";

export default async function DemoAcaraPage({ searchParams }: { searchParams: Promise<{ halaman?: string; awal?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { halaman = "ringkasan", awal } = await searchParams;
  if (halaman === "semua") return DevEventListPage();

  const level = awal === "terkirim" ? 2 : awal === "terisi" ? 1 : 0;
  const base = createSeedEvent();
  const visit = templateOf("kunjungan-klien")!;
  const event: EventRecord = {
    ...base, id: "10f3a511-2331-4000-8000-000000000001", code: "AB23CD", event_kind: "kunjungan", title: "Kunjungan PT Sinar Abadi", status: level || halaman !== "ringkasan" ? "published" : "draft",
    starts_at: "2026-12-17T10:00:00+07:00", venue_name: "Kantor Werkudara", address: "Yogyakarta", invitation_mode: "personal", greeting: "Selamat datang di Werkudara", language: "id_en",
    sections: base.sections.map(section => ({ ...section, enabled: (visit.modules as string[]).includes(section.key) })),
  };
  const frame = (current: Parameters<typeof EventConsole>[0]["current"], children: React.ReactNode, wide = false) =>
    <EventConsole event={event} current={current} phase={undefined} person={person} previewLinks={links} wide={wide}>{children}</EventConsole>;

  const guests = [{ name: "Contoh Budi Hartono", preferred: "Pak Budi", position: "Direktur, PT Sinar Abadi", phone: "0812 0000 0001" }, { name: "Contoh Sari Dewi", preferred: "Bu Sari", position: "Manajer Program", phone: "" }];
  const filled: HostingBrief = {
    ...emptyBrief(), host_name: "Rina", host_role: "Business Development", guests, relation: "client", first_visit: false, history: "Event tahunan 2025",
    meals: ["snack", "lunch"], meal_places: ["Vasuki"], purpose: "Presentasi konsep acara 2027 dan sesi pelatihan untuk tim mereka.", outcome: "Konsep dan jadwal disetujui",
  };
  const brief = level || halaman !== "ringkasan" ? filled : { ...emptyBrief(), guests: [] };
  const places = Object.values(PLAN_SPOTS).map(spot => spot.label).filter(label => !/^Ruang d+$|Mushola/.test(label));

  if (halaman === "ringkasan") {
    const invitations = level === 2 ? [{ last_sent_at: NOW }, { last_sent_at: null }] : level === 1 ? [{ last_sent_at: null }, { last_sent_at: null }] : [];
    const format = (iso: string) => new Date(iso).toLocaleString("id-ID", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Jakarta" });
    const data: StepsData = {
      summary: visitSummary({ event, brief, invitations, photos: level === 2 ? 3 : 0 }, format), event, brief: { brief, version: 1, migrated: true }, places,
      invitations: invitations.length, sent: invitations.filter(item => item.last_sent_at).length, photos: level === 2 ? 3 : 0,
      hrefs: { sheet: links.pages.beo, invitations: links.pages.invitations, responses: links.pages.responses, gallery: links.pages.gallery, feedback: links.pages.feedback },
    };
    return frame("summary", <EventSteps key={awal} data={data} />);
  }

  if (halaman === "halaman") {
    const staff = [{ id: "5f000000-0000-4000-8000-000000000001", name: "Contoh Raka Pratama", role: "Hospitality", phone: "0812 0000 0001", photo: { url: "https://picsum.photos/seed/wk-staf1/200/200", alt: "", srcset: [] }, active: true, sort_order: 1 }];
    return frame("edit", <EventEditor event={event} origin="https://journey.werkudara.group" staff={staff} superAdmin={false} posterDesigns={[]} previewSrc="/dev-preview/pratinjau-langsung" photoCount={0} previewGuest="Contoh Budi Hartono" dangerZone={<DeleteEvent event={event} isFeatured={false} bare />} />, true);
  }

  if (halaman === "tamu") {
    const row = (n: number, over: Partial<RsvpRecord>): RsvpRecord => ({ id: `5b1d0000-0000-4000-8000-00000000000${n}`, event_id: event.id, name: `Contoh Tamu ${n}`, organization: "PT Sinar Abadi", attendance: "yes", phone: "", email: "", has_allergy: false, allergy_details: "", created_at: NOW, ...over } as RsvpRecord);
    const items = [row(1, { phone: "0812 0000 0001", whatsapp_consent: true, invitation_id: "x" } as Partial<RsvpRecord>), row(2, { attendance: "no", email: "contoh@example.com" }), row(3, { has_allergy: true, allergy_details: "Kacang", phone: "0812 0000 0003" })];
    return frame("responses", <ResponsesView eventId={event.id} initial={{ items, total: 3, page: 1, pageSize: 50 }} initialFilters={{ attendance: "", q: "" }} guests={[{ id: "5b1d0000-0000-4000-8000-0000000000a1", name: "Contoh Budi Hartono" }]} canAdd />);
  }

  if (halaman === "tautan") {
    const guest = (n: number, name: string, over: Partial<EventInvitation> = {}): EventInvitation => ({
      id: `7a1d0000-0000-4000-8000-00000000000${n}`, event_id: event.id, name, token: String(n).repeat(64), active: true, created_at: NOW, updated_at: NOW,
      phone: null, party_size_max: 1, last_sent_at: null, send_count: 0, first_opened_at: null, last_opened_at: null, open_count: 0, short_token: null, rsvp: null, ...over,
    });
    const list = [guest(1, "Contoh Budi Hartono", { phone: "6281200000001", last_sent_at: NOW, send_count: 1, first_opened_at: NOW, last_opened_at: NOW, open_count: 2 }), guest(2, "Contoh Sari Dewi", { phone: "6281200000002" })];
    return frame("invitations", <InvitationManager event={event} initial={list} migrated origin="https://journey.werkudara.group" publicLink={<PublicLinkCard event={event} origin="https://journey.werkudara.group" />} />);
  }

  if (halaman === "persiapan") {
    const answer = (name: string, over: Partial<RsvpRecord>): RsvpRecord => ({ id: crypto.randomUUID(), event_id: event.id, name, organization: "", attendance: "yes", phone: "", email: "", has_allergy: false, allergy_details: "", created_at: NOW, ...over } as RsvpRecord);
    const rsvps = [answer("Contoh Budi Hartono", { dietary: ["vegetarian"] }), answer("Contoh Sari Dewi", { party_size: 2 })];
    const state = { ...emptyBeo, notes: "Makan siang prasmanan." };
    return frame("beo", <BeoView event={event} summary={beoSummary(event, rsvps, null)} initial={state} revisions={[]} migrated brief={{ brief: filled, version: 1, migrated: true }} places={places} />, true);
  }

  if (halaman === "foto") {
    const statuses: GalleryPhoto["status"][] = ["ready", "ready", "pending", "ready", "ready", "ready"];
    const photos: GalleryPhoto[] = statuses.map((status, n) => ({
      id: `9a000000-0000-4000-8000-00000000000${n}`, status, width: 1600, height: 1000, caption: "", alt: "", sort_order: n, created_at: NOW, original_bytes: 1000,
      thumb_url: `https://picsum.photos/seed/wk-demo${n}/480/300`, large_url: `https://picsum.photos/seed/wk-demo${n}/1600/1000`,
    }));
    return frame("gallery", <GalleryManager event={event} initial={photos} configured migrated linksMigrated links={[]} guestsSee={false} tvOn />);
  }

  if (halaman === "survei") {
    return frame("feedback", <FeedbackView eventId={event.id} initial={{ items: [], total: 0, page: 1, pageSize: 50 }} />);
  }
  notFound();
}
