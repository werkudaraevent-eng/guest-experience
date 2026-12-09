import { createSeedEvent } from "@/lib/seed-event";
import type { EventRecord, RsvpRecord } from "@/lib/types";
import { hostingGuestCalendar, PLACE_GUIDE_PATH } from "@/lib/routes";
import type { Invitation } from "./invitation";

/*
 * A Hosting visit as the guest page of an event (8 Dec 2026): the guest sees the same Welcome page
 * as for any Kunjungan Kantor (Beranda, Cara datang, Jadwal, Konfirmasi). Pure, so what the guest is
 * told is tested. The event is made up for the page and never stored; its address for the answers
 * is /api/events/hosting/... (see hostingEventSlug).
 */

/** The slug of the made-up event: the guest page sends its answers to /api/events/hosting/i/<token>/..., a route of Hosting's own. */
export const hostingEventSlug = "hosting";
/** The office at dusk (the real photograph the place guide uses): the cover of every guest page. */
const COVER = { url: "/panduan-ke-werkudara/assets/exterior-1280.webp", alt: "Kantor Werkudara di waktu senja", srcset: [{ width: 768, url: "/panduan-ke-werkudara/assets/exterior-768.webp" }, { width: 1280, url: "/panduan-ke-werkudara/assets/exterior-1280.webp" }] };
/** Where the visit is, always the office: a room inside it (Limasan) is the place's name, not another address. */
const OFFICE = { address: "Jl. Bhinneka No. 09 RT 03/RW 07, Pondok, Condong Catur, Depok, Sleman", url: "https://maps.app.goo.gl/ctLcnKszth9QX83AA" };

const at = (date: string, time: string) => `${date}T${time}:00+07:00`;

export function eventOfInvitation(invitation: Invitation): EventRecord {
  const seed = createSeedEvent();
  const starts = at(invitation.date, invitation.time);
  const ends = invitation.endTime ? at(invitation.date, invitation.endTime) : null;
  return {
    ...seed,
    id: `hosting-${invitation.guestId}`, slug: hostingEventSlug, status: "published", event_kind: "kunjungan", invitation_mode: "personal",
    title: invitation.title, subtitle: invitation.host ? `${invitation.host} dan tim Werkudara menantikan kedatangan Anda.` : "Tim Werkudara menantikan kedatangan Anda.", organizer: "Werkudara", greeting: "", introduction: "", closing: "",
    starts_at: starts, ends_at: ends, timezone: "Asia/Jakarta",
    venue_name: invitation.place, address: OFFICE.address, location_url: OFFICE.url, location_embed_url: "", location_display: "manual", arrival_notes: "",
    theme: { key: "tamu", corners: "soft" },
    hero: { ...seed.hero, ...COVER, focus: "center", text_position: "left" },
    rsvp_enabled: true, rsvp_closes_at: null, feedback_enabled: false, review_enabled: false,
    contact: { ...seed.contact, name: "", phone: "" },
    // One screen (compact): the facts, the address with its map link, the calendar and the confirmation. No tabs, tiles or extra screens.
    sections: seed.sections.map(section => ({ ...section, enabled: section.key === "rsvp" })),
    topics: [], feedback_questions: [], day_note: "", guest_estimate: null, translations: { en: { ...seed.translations.en } },
    agenda: [{ id: `hosting-agenda-${invitation.guestId}`, starts_at: starts, ends_at: ends ?? starts, title: `Bersama ${invitation.host}`, description: invitation.place, sort_order: 0 }],
    agenda_details: {}, presentation_pdf_url: "", about_image: { url: "", alt: "", srcset: [] },
  };
}

/** The guest's answer as the page's own record (so it shows "Terkonfirmasi" and opens for a change), or null before they answered. */
export function rsvpOfInvitation(invitation: Invitation): RsvpRecord | null {
  const answer = invitation.answer;
  if (!answer) return null;
  return {
    id: invitation.guestId, event_id: `hosting-${invitation.guestId}`, name: invitation.guest, organization: answer.organization || invitation.company || "-",
    attendance: answer.attendance, phone: "", email: "", has_allergy: answer.dietary.includes("allergy"), allergy_details: answer.allergy,
    party_size: answer.partySize, companion_names: answer.companions, dietary: answer.dietary, dietary_other: answer.other,
    access: answer.access, access_other: answer.accessOther, created_at: answer.at, updated_at: answer.at, source: "guest",
  };
}

/** How many people one confirmation may cover: a company says how many come; one person comes alone. */
export const partyMaxOf = (invitation: Invitation): number => invitation.mode === "perusahaan" ? Math.max(1, Math.min(10, invitation.people ?? 1)) : 1;

/** What the guest page needs besides the event: who is asked, what is already known, and the compact one-screen layout. */
export function guestPageProps(invitation: Invitation) {
  return {
    event: eventOfInvitation(invitation),
    // The host knows the guest and their company, so the confirmation asks only what is new (who comes, food, access).
    invitation: { name: invitation.guest, token: invitation.token, short_token: null, rsvp: rsvpOfInvitation(invitation), party_size_max: partyMaxOf(invitation), organization: invitation.company || (invitation.mode === "perusahaan" ? invitation.guest : "") },
    compact: { calendarPath: hostingGuestCalendar(invitation.token), greeting: `Selamat datang, ${invitation.guest}`, host: invitation.host, calendarLabel: "Simpan ke kalender", guide: { href: PLACE_GUIDE_PATH, label: "Ke Your Visit" } },
  };
}
