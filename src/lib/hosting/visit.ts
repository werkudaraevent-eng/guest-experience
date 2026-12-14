/*
 * Hosting (8 Dec 2026), the phone app for office visits: what a visit and its guests are, and the
 * small rules around them (who can still be sent a message, how far a visit has come, the
 * WhatsApp message). The prototype keeps visits in memory; the real app will keep them in the
 * event (brief + invitations), so none of this depends on where they are stored.
 */

import type { Dietary } from "@/lib/types";
import { dietaryAdminLabels } from "@/lib/rsvp-labels";
import { hostingGuestPath } from "@/lib/routes";
import { NO_DETAILS, type Details } from "./fields";
import { mealKeys } from "./meals";
import { CARD_SUBTITLE, cardLayout, cardTheme, MOST_PHOTOS, type CardLayout, type TvPhoto, type TvTheme } from "./card";

export const MAX_GUESTS = 10;
export const DEFAULT_PLACE = "Kantor Werkudara";

/** Where a guest is: nothing sent yet, sent, opened their page, or arrived. */
export type GuestState = "belum" | "terkirim" | "dibuka" | "hadir";
/** Guests are listed one by one (`orang`) or by company (`perusahaan`: the name is the company, the number is one contact who passes it on). */
export type GuestMode = "orang" | "perusahaan";
/** What a guest answered about food on the full invitation (vegetarian, allergy with what, something else); only guests who opened it can have answered. */
export type FoodAnswer = { needs: Dietary[]; allergy?: string; other?: string };
/** What a guest answered on the invitation: they can come, or they cannot (empty: not yet). */
export type Rsvp = "ya" | "tidak";
export const RSVP_WORD: Record<Rsvp, string> = { ya: "Bisa hadir", tidak: "Tidak bisa hadir" };
/** A guest's answer in a few words: "Bisa hadir", "Bisa hadir, 3 orang", "Tidak bisa hadir"; empty before they answered. */
export const rsvpLine = (guest: { rsvp?: Rsvp; party?: number }): string => guest.rsvp ? `${RSVP_WORD[guest.rsvp]}${guest.rsvp === "ya" && guest.party && guest.party > 1 ? `, ${guest.party} orang` : ""}` : "";
/**
 * `token` is the guest's own address (the real app only; the prototype has none): their invitation
 * page is /k/<token>. `rsvp` is their answer to "can you come", `party` how many come when it is more than one.
 */
export type Guest = { id: string; name: string; phone: string; state: GuestState; contact?: string; people?: number; position?: string; food?: FoodAnswer; token?: string; rsvp?: Rsvp; party?: number };
export type Visit = {
  id: string; title: string; date: string; time: string; place: string; pic: string; owner: string;
  mode: GuestMode; guests: Guest[]; purpose: string;
  /** The meal option's key (meals.ts): kept as it was picked, read through the options GA/HR keep. */
  meal: string;
  /** Optional details GA asks for: the end time, who accompanies the guest, whether it is their first visit, a note on the food, and whether GA has been told. */
  endTime: string; companions: string; firstVisit: FirstVisit; mealNote: string; gaSent: boolean;
  /** The guests' company when several people of one company come, and the longer notes of fields.ts. */
  company: string; details: Details;
  /** What the guest opens from the invitation: nothing (only the WhatsApp text), the guide app (where, when, how to get here), or the full invitation as an event has it (with the reply). */
  minisite: Minisite;
  /** What happened to the visit, oldest first: made, invitations sent, GA told, guests arrived, changes. Shown as the history in Journey Admin. */
  log: LogEntry[];
  /** What the lobby TV shows for this visit; each part empty means the automatic one (see tvOf). */
  tv?: Partial<TvSetting>;
};
/** How the lobby TV draws the welcome: the Werkudara sign, the cover photo, or plain. Same three as Admin TV. */
export type TvDesign = "werkudara" | "foto" | "polos";
/** "Foto" (12 Dec 2026, was "Foto kantor"): any photo the maker uploads, not only the office. */
export const TV_DESIGN_WORD: Record<TvDesign, string> = { werkudara: "Werkudara", foto: "Foto", polos: "Polos" };
/** The backgrounds offered (12 Dec 2026): "Polos" is gone; a visit that had it shows "Foto" without a photo, the same dark plain. */
export const TV_DESIGNS: TvDesign[] = ["werkudara", "foto"];
/**
 * `name` is the line big on the screen, `note` the one under it, `thanks` what the thank-you screen
 * says after the visit, `photo` the picture of the "Foto kantor" design (empty: none yet).
 * `thanksOn`: whether the TV switches to the thank-you card after the visit (on unless turned off),
 * `thanksMin`: for how many minutes it stays up.
 * `lead`: the guest who leads a group of three or more (a guest's id; empty: the first guest), named on the
 * screen as "<lead> dan Team" (14 Dec 2026, owner's note: "A, B dan 1 lainnya" read oddly).
 * `thanksName`, `thanksNote`: the name and the company on the thank-you card, its own (14 Dec 2026, owner's
 * note): left empty they follow the welcome's, so a card set up once is right on both screens.
 * `theme`, `layout`, `photos`: the signage card (Casual or Corporate, with its layout and the photos in its slots);
 * "klasik" is the card the TV had before and ignores the other two.
 */
export type TvSetting = { design: TvDesign; name: string; note: string; lead: string; thanksName: string; thanksNote: string; thanks: string; photo: string; thanksOn: boolean; thanksMin: number; theme: TvTheme; layout: CardLayout; photos: TvPhoto[] };
export const TV_THANKS = "Senang sekali menyambut Anda hari ini. Sampai jumpa kembali di Werkudara.";
/** How long the thank-you card can stay up after the visit, in minutes (the first is the default). At most an hour (12 Dec 2026, owner's feedback). */
export const TV_THANKS_CHOICES = [60, 30, 15, 5] as const;
export const TV_THANKS_MOST = 60;
export const sayThanksMin = (minutes: number) => minutes % 60 === 0 ? `${minutes / 60} jam` : `${minutes} menit`;
/** A length typed or stored by someone: a whole number of minutes from 5, at most an hour (a longer one stored before 12 Dec 2026 is cut to an hour), else the default. */
export const thanksMinutes = (value: unknown): number => typeof value === "number" && Number.isInteger(value) && value >= 5 ? Math.min(value, TV_THANKS_MOST) : 60;
/** `at` is local time as "2026-12-08T09:15". */
export type LogEntry = { at: string; text: string };
export type Minisite = "tidak" | "panduan" | "lengkap";
export const MINISITE_WORD: Record<Minisite, string> = { tidak: "Tanpa minisite", panduan: "Panduan ke Werkudara", lengkap: "Undangan lengkap" };
export const MINISITE_HINT: Record<Minisite, string> = {
  tidak: "Tamu hanya menerima pesan WhatsApp, tanpa link. Status Dibuka tidak tersedia.",
  panduan: "Tamu membuka Panduan ke Werkudara yang sudah ada: cara menuju kantor dan suasana kantor. Isinya sama untuk semua tamu, jadi tanpa nama kunjungan dan status Dibuka tidak tersedia.",
  lengkap: "Halaman kunjungan yang dibuat dari data kunjungan ini: acara, konfirmasi hadir, dan panduan ke Werkudara. Status Dibuka dan Hadir terlihat.",
};
/** The existing public guide, the same page for every guest. */
export const GUIDE_LINK = "https://journey.example/your-visit";
export type FirstVisit = "ya" | "tidak" | "";
export const MODE_NOUN: Record<GuestMode, string> = { orang: "Tamu", perusahaan: "Perusahaan" };

/** "12" → 12; nothing sensible → undefined (required for a company guest since 12 Dec 2026, checked by draftMissing and the schema). */
export function parsePeople(text: string | undefined): number | undefined {
  const n = Number.parseInt((text ?? "").trim(), 10);
  return Number.isFinite(n) && n > 0 && n <= 999 ? n : undefined;
}

export const GUEST_STATES: GuestState[] = ["belum", "terkirim", "dibuka", "hadir"];
/** What each state means, said plainly under its count. */
export const GUEST_HINT: Record<GuestState, string> = { belum: "Belum dikirimi undangan", terkirim: "Sudah dikirim, belum dibuka", dibuka: "Sudah membuka halaman tamu", hadir: "Sudah datang dan check-in" };
export const GUEST_WORD: Record<GuestState, string> = { belum: "Belum dikirim", terkirim: "Terkirim", dibuka: "Dibuka", hadir: "Hadir" };

const DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

const LONG_MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
/** "2026-12-10" → "10 Desember 2026", the date line of the thank-you card. */
export function sayLongDate(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(day.getTime())) return date;
  return `${day.getUTCDate()} ${LONG_MONTHS[day.getUTCMonth()]} ${day.getUTCFullYear()}`;
}
/** "2026-12-10" → "Kam, 10 Des". */
export function sayDay(date: string): string {
  const day = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(day.getTime())) return date;
  return `${DAYS[day.getUTCDay()]}, ${day.getUTCDate()} ${MONTHS[day.getUTCMonth()]}`;
}
/** Now, as the local "2026-12-08T09:15" the log uses. */
export function stamp(now: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}T${two(now.getHours())}:${two(now.getMinutes())}`;
}
/** "2026-12-08T09:15" → "Sel, 8 Des · 09.15". */
export const sayStamp = (at: string) => `${sayDay(at.slice(0, 10))} · ${sayTime(at.slice(11, 16))}`;
/** The visit with one more line in its history. */
export const logged = (visit: Visit, text: string, at: string = stamp()): Visit => ({ ...visit, log: [...visit.log, { at, text }] });

/** How many people come: each guest's group size (a company's, or a guest with others since 12 Dec 2026), else one. */
export const headcount = (visit: Pick<Visit, "guests">) => visit.guests.reduce((sum, guest) => sum + (guest.people ?? 1), 0);

/** "10:00" → "10.00" (the way people write it here). */
export const sayTime = (time: string) => time.replace(":", ".");
/** "12:00", "13:00" → "12.00 - 13.00"; no end time → "12.00". */
export const sayTimes = (time: string, end: string) => end ? `${sayTime(time)} - ${sayTime(end)}` : sayTime(time);
/** "2026-12-08" → "08-12-2026", the way the request form writes it. */
export const formDate = (date: string) => date.split("-").reverse().join("-");

/** A WhatsApp number as digits with the country code: 0812… and +62812… and 812… all become 62812…; null when it cannot be one. */
export function waNumber(phone: string): string | null {
  const digits = phone.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
  let national = digits.startsWith("+") ? digits.slice(1) : digits;
  if (national.startsWith("62")) national = national.slice(2);
  else if (national.startsWith("0")) national = national.slice(1);
  return /^8\d{8,12}$/.test(national) ? `62${national}` : null;
}

/** Where the links in a message point: this site in the real app, a made-up one in the prototype. */
const EXAMPLE_ORIGIN = "https://journey.example";
const originOf = (real: boolean) => real && typeof window !== "undefined" ? window.location.origin : EXAMPLE_ORIGIN;

/** The message a guest gets, with their own link (the guest's real page when they have a token; made up in the prototype). */
export function inviteMessage(visit: Visit, guest: Guest, origin?: string): string {
  // With a mini site the message ends in the guest's own link; without one it is the plain invitation.
  const base = origin ?? originOf(!!guest.token);
  const own = guest.token ? `${base}${hostingGuestPath(guest.token)}` : `${base}/u/${visit.id}-${guest.id}`;
  const guide = visit.minisite === "panduan" ? ` Panduan menuju kantor ada di sini: ${origin ? `${origin}/your-visit` : GUIDE_LINK}.`
    : visit.minisite === "lengkap" ? ` Undangan lengkap dan konfirmasi hadir ada di sini: ${own}.` : "";
  if (visit.mode === "perusahaan") {
    const group = guest.people ? ` (${guest.people} orang)` : "";
    return `Halo ${guest.contact || "Bapak/Ibu"}, kami dari Werkudara mengundang ${guest.name}${group} ke ${visit.title} pada ${sayDay(visit.date)}, pukul ${sayTime(visit.time)}, di ${visit.place}. Mohon diteruskan ke rombongan.${guide} Sampai bertemu!`;
  }
  return `Halo ${guest.name}, kami dari Werkudara mengundang Anda ke ${visit.title} pada ${sayDay(visit.date)}, pukul ${sayTime(visit.time)}, di ${visit.place}.${guide} Sampai bertemu!`;
}
export function waLink(visit: Visit, guest: Guest): string | null {
  const number = waNumber(guest.phone);
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(inviteMessage(visit, guest))}` : null;
}

export function guestCounts(visit: Visit) {
  const total = visit.guests.length;
  const sent = visit.guests.filter(guest => guest.state !== "belum").length;
  const present = visit.guests.filter(guest => guest.state === "hadir").length;
  return { total, sent, present, unsent: total - sent };
}
/** How many guests are in each state. */
export function stateCounts(visit: Visit): Record<GuestState, number> {
  const counts: Record<GuestState, number> = { belum: 0, terkirim: 0, dibuka: 0, hadir: 0 };
  for (const guest of visit.guests) counts[guest.state]++;
  return counts;
}
/** The guest to send to next, in the order they were added. */
export const nextToSend = (visit: Visit): Guest | null => visit.guests.find(guest => guest.state === "belum" && waNumber(guest.phone)) ?? null;

export const isDone = (visit: Visit, today: string) => visit.date < today;

/** One line under a visit in a list: how far the guests have come, as a word and a tone for the status mark. */
export function visitStatus(visit: Visit, today: string): { word: string; tone: "kosong" | "menunggu" | "sah" } {
  const { total, sent, present } = guestCounts(visit);
  if (total === 0) return { word: "Belum ada tamu", tone: "kosong" };
  if (isDone(visit, today)) return { word: `${present} dari ${total} hadir`, tone: present > 0 ? "sah" : "kosong" };
  if (sent === 0) return { word: "Belum dikirim", tone: "kosong" };
  return { word: sent === total ? `Terkirim ke ${total} tamu` : `${sent} dari ${total} terkirim`, tone: sent === total ? "sah" : "menunggu" };
}

export type DraftGuest = { name: string; phone: string; contact?: string; people?: string; position?: string };
/** What a returning guest's earlier visits already say (directory.ts), carried into the new visit so it is not typed again. */
export type Carry = { company: string; firstVisit: FirstVisit; details: Partial<Details> };
export type Draft = { title: string; date: string; time: string; endTime: string; place: string; pic: string; mode: GuestMode; minisite: Minisite; guests: DraftGuest[]; carry?: Carry };
/** What is still missing before a visit can be made: a name, a day, a time, and at least one guest with a name and a usable number. */
export function draftMissing(draft: Draft): string[] {
  const missing: string[] = [];
  if (!draft.title.trim()) missing.push("nama kunjungan");
  if (!draft.date) missing.push("tanggal");
  if (!draft.time) missing.push("jam");
  const filled = draft.guests.filter(guest => guest.name.trim() || guest.phone.trim());
  const company = draft.mode === "perusahaan";
  if (filled.length === 0) missing.push(company ? "satu perusahaan" : "satu tamu");
  else if (filled.some(guest => !guest.name.trim() || !waNumber(guest.phone))) missing.push(company ? "nama perusahaan dan nomor WhatsApp kontak" : "nama dan nomor WhatsApp tamu");
  // GA prepares food and seats by it (12 Dec 2026): a company's head count is required.
  if (company && filled.some(guest => parsePeople(guest.people) === undefined)) missing.push("jumlah orang");
  return missing;
}

let counter = 0;
export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}`;

export function visitFromDraft(draft: Draft, owner: string): Visit {
  const id = newId("v");
  return {
    id, mode: draft.mode, minisite: draft.minisite, title: draft.title.trim(), date: draft.date, time: draft.time, endTime: draft.endTime, place: draft.place.trim() || DEFAULT_PLACE, pic: draft.pic.trim() || owner, owner,
    guests: draft.guests.filter(guest => guest.name.trim() && waNumber(guest.phone)).map((guest, index) => ({ id: `g${index + 1}`, name: guest.name.trim(), phone: guest.phone.trim(), state: "belum" as const, position: guest.position?.trim() || undefined, people: parsePeople(guest.people), ...(draft.mode === "perusahaan" ? { contact: guest.contact?.trim() || undefined } : {}) })),
    purpose: "", meal: "tidak", companions: "", firstVisit: draft.carry?.firstVisit ?? "", mealNote: "", gaSent: false, company: draft.carry?.company ?? "", details: { ...NO_DETAILS, ...draft.carry?.details },
    log: [{ at: stamp(), text: `Kunjungan dibuat oleh ${owner}${draft.minisite === "tidak" ? "" : ` · ${MINISITE_WORD[draft.minisite]}`}` }],
  };
}

/** Made-up visits and people for the prototype (8 Dec 2026). */
export const PROTOTYPE_TODAY = "2026-12-08";
export const PROTOTYPE_ME = "Dita Contoh";
type SampleVisit = Omit<Visit, "endTime" | "companions" | "firstVisit" | "mealNote" | "gaSent" | "company" | "details" | "minisite" | "log"> & Partial<Pick<Visit, "endTime" | "companions" | "firstVisit" | "mealNote" | "gaSent" | "company" | "minisite" | "log">> & { details?: Partial<Details> };
const madeUpVisits = (): Visit[] => ([
  { id: "v1", title: "Kunjungan PT Maju Bersama", date: "2026-12-10", time: "10:00", place: DEFAULT_PLACE, pic: PROTOTYPE_ME, owner: PROTOTYPE_ME,
    purpose: "Mengenalkan layanan acara perusahaan", meal: "siang", mode: "orang", endTime: "11:30", companions: "Ibu Dita dan tim sales", firstVisit: "ya", mealNote: "lunch bersama karyawan", company: "PT Maju Bersama", minisite: "lengkap",
    details: { relation: "Calon klien", agenda: "Rencana acara akhir tahun untuk 200 karyawan", preferences: "Kopi hitam, tidak makan pedas", venue: "Limasan", logistics: "Setup muat 4 orang dengan TV" },
    log: [
      { at: "2026-12-04T09:20", text: `Kunjungan dibuat oleh ${PROTOTYPE_ME} · Undangan lengkap` },
      { at: "2026-12-04T09:34", text: "Detail kunjungan dilengkapi" },
      { at: "2026-12-05T10:05", text: "Undangan dikirim ke Bapak Andi Contoh" },
      { at: "2026-12-05T10:06", text: "Undangan dikirim ke Ibu Sari Contoh" },
      { at: "2026-12-06T08:41", text: "Bapak Andi Contoh membuka undangan" },
    ],
    guests: [
      { id: "g1", name: "Bapak Andi Contoh", phone: "0812 0000 0001", state: "dibuka", position: "Direktur", food: { needs: ["vegetarian", "allergy"], allergy: "udang" }, rsvp: "ya" },
      { id: "g2", name: "Ibu Sari Contoh", phone: "0812 0000 0002", state: "terkirim" },
      { id: "g3", name: "Bapak Budi Contoh", phone: "0812 0000 0003", state: "belum" },
    ] },
  { id: "v2", title: "Studi banding Dinas Pariwisata", date: "2026-12-15", time: "09:00", place: DEFAULT_PLACE, pic: PROTOTYPE_ME, owner: PROTOTYPE_ME, purpose: "", meal: "tidak", mode: "perusahaan", minisite: "lengkap",
    guests: [
      { id: "g1", name: "Dinas Pariwisata Contoh", phone: "0812 0000 0004", state: "belum", contact: "Ibu Rina Contoh", people: 6 },
    ] },
  { id: "v3", title: "Tur kantor Universitas Contoh", date: "2026-12-12", time: "13:30", place: DEFAULT_PLACE, pic: "Raka Contoh", owner: "Raka Contoh", purpose: "Kunjungan industri mahasiswa", meal: "kopi", mode: "orang",
    guests: [
      { id: "g1", name: "Ibu Dewi Contoh", phone: "0812 0000 0006", state: "terkirim" },
      { id: "g2", name: "Bapak Eko Contoh", phone: "0812 0000 0007", state: "terkirim" },
      { id: "g3", name: "Ibu Lina Contoh", phone: "0812 0000 0008", state: "terkirim" },
      { id: "g4", name: "Bapak Hadi Contoh", phone: "0812 0000 0009", state: "terkirim" },
    ] },
  { id: "v4", title: "Kunjungan Bank Contoh", date: "2026-12-02", time: "14:00", place: DEFAULT_PLACE, pic: PROTOTYPE_ME, owner: PROTOTYPE_ME, purpose: "Penjajakan acara akhir tahun", meal: "kopi", mode: "orang", minisite: "tidak", company: "Bank Contoh", firstVisit: "ya", gaSent: true,
    details: { relation: "Klien", preferences: "Teh tanpa gula", comfort: "Butuh kursi tanpa tangga", agenda: "Penjajakan acara akhir tahun" },
    log: [
      { at: "2026-11-27T13:10", text: `Kunjungan dibuat oleh ${PROTOTYPE_ME} · Tanpa minisite` },
      { at: "2026-11-27T13:12", text: "Undangan dikirim lewat WhatsApp ke 2 tamu" },
      { at: "2026-11-30T15:02", text: "Tim GA diberi tahu" },
      { at: "2026-12-02T13:52", text: "Ibu Maya Contoh dan Bapak Rudi Contoh tiba" },
    ],
    guests: [
      { id: "g1", name: "Ibu Maya Contoh", phone: "0812 0000 0010", state: "hadir" },
      { id: "g2", name: "Bapak Rudi Contoh", phone: "0812 0000 0011", state: "hadir" },
    ] },
] satisfies SampleVisit[]).map(visit => ({ endTime: "", companions: "", firstVisit: "" as FirstVisit, mealNote: "", gaSent: false, company: "", minisite: "panduan" as Minisite, log: [] as LogEntry[], ...visit, details: { ...NO_DETAILS, ...visit.details } }));

/** The made-up visits as one named person's own: the prototype signed in with a real account keeps that name on them. */
export const sampleVisits = (owner = PROTOTYPE_ME): Visit[] => owner === PROTOTYPE_ME
  ? madeUpVisits()
  : JSON.parse(JSON.stringify(madeUpVisits()).replaceAll(PROTOTYPE_ME, JSON.stringify(owner).slice(1, -1))) as Visit[];

/**
 * More made-up visits for the prototype's home (10 Dec 2026): other people's on several days (one on
 * today, one on the same day as the person's own, two the week after) and one of the person's own
 * next month, so the calendar, the groups by day and the "Kamu" mark all show. Kept apart from
 * sampleVisits, whose four the tests read one by one.
 */
const moreMadeUpVisits = (owner: string): Visit[] => ([
  { id: "v5", title: "Rapat vendor katering", date: "2026-12-08", time: "15:00", endTime: "16:00", place: DEFAULT_PLACE, pic: "Sinta Contoh", owner: "Sinta Contoh", purpose: "", meal: "kopi", mode: "orang",
    guests: [{ id: "g1", name: "Ibu Wening Contoh", phone: "0812 0000 0021", state: "terkirim" }] },
  { id: "v6", title: "Kunjungan Komunitas Fotografi Contoh", date: "2026-12-10", time: "14:00", place: DEFAULT_PLACE, pic: "Bima Contoh", owner: "Bima Contoh", purpose: "", meal: "tidak", mode: "perusahaan",
    guests: [{ id: "g1", name: "Komunitas Fotografi Contoh", phone: "0812 0000 0022", state: "belum", contact: "Bapak Yoga Contoh", people: 12 }] },
  { id: "v7", title: "Audit klien PT Sinar Contoh", date: "2026-12-15", time: "13:00", endTime: "15:00", place: DEFAULT_PLACE, pic: "Sinta Contoh", owner: "Sinta Contoh", purpose: "", meal: "siang", mode: "orang", company: "PT Sinar Contoh",
    guests: [{ id: "g1", name: "Bapak Tono Contoh", phone: "0812 0000 0023", state: "terkirim" }, { id: "g2", name: "Ibu Ratna Contoh", phone: "0812 0000 0024", state: "dibuka" }] },
  { id: "v8", title: "Kunjungan Sekolah Contoh", date: "2026-12-22", time: "10:00", place: DEFAULT_PLACE, pic: "Bima Contoh", owner: "Bima Contoh", purpose: "", meal: "kopi", mode: "perusahaan",
    guests: [{ id: "g1", name: "SMA Contoh", phone: "0812 0000 0025", state: "terkirim", contact: "Ibu Fitri Contoh", people: 20 }] },
  { id: "v9", title: "Kick-off acara tahunan PT Arta Contoh", date: "2027-01-06", time: "10:00", endTime: "12:00", place: DEFAULT_PLACE, pic: owner, owner, purpose: "", meal: "siang", mode: "orang", company: "PT Arta Contoh", gaSent: true,
    guests: [{ id: "g1", name: "Bapak Joko Contoh", phone: "0812 0000 0026", state: "terkirim" }] },
] satisfies SampleVisit[]).map(visit => ({ endTime: "", companions: "", firstVisit: "" as FirstVisit, mealNote: "", gaSent: false, company: "", minisite: "panduan" as Minisite, log: [] as LogEntry[], ...visit, details: { ...NO_DETAILS } }));
/** The prototype's visits: the four of sampleVisits and the others' around them. */
export const prototypeVisits = (owner = PROTOTYPE_ME): Visit[] => [...sampleVisits(owner), ...moreMadeUpVisits(owner)];

/** Where a visit's full detail is read by the GA team (made up in the prototype; the real one is the Hosting app's page for the visit). */
export const hostingLink = (visit: Visit) => `https://journey.example/hosting/${visit.id}`;

/** What a group of three or more is called after its lead. */
export const TEAM_WORD = "dan Team";
/** The guest who leads the group: the one picked on the TV sheet, else the first. */
export const leadGuest = (visit: Visit): Guest | undefined => visit.guests.find(guest => guest.id === visit.tv?.lead) ?? visit.guests[0];
/** The people in one short line: one or two names as they are, three or more as "<lead> dan Team". */
function shortNames(visit: Visit): string {
  const names = visit.guests.map(guest => guest.name);
  return names.length <= 2 ? names.join(" dan ") : `${leadGuest(visit)?.name ?? names[0]} ${TEAM_WORD}`;
}

/**
 * The TV's words for a visit: what was typed for it, else the automatic ones. The name is the
 * company when one is given (or the guest of a company visit), else the guests in one short line.
 */
export function tvOf(visit: Visit): TvSetting {
  const company = visit.mode === "perusahaan" ? visit.guests[0]?.name ?? "" : visit.company;
  const auto = visit.mode === "perusahaan" ? company : visit.guests.length ? shortNames(visit) : visit.title;
  const own = visit.tv ?? {};
  const name = own.name?.trim() || auto;
  const note = own.note?.trim() || (visit.mode === "perusahaan" ? "" : visit.company);
  return {
    design: own.design === "polos" ? "foto" : own.design ?? "werkudara",
    name,
    note,
    lead: leadGuest(visit)?.id ?? "",
    thanksName: own.thanksName?.trim() || name,
    thanksNote: own.thanksNote?.trim() || note,
    thanks: own.thanks?.trim() || TV_THANKS,
    photo: own.photo ?? "",
    thanksOn: own.thanksOn !== false,
    thanksMin: thanksMinutes(own.thanksMin),
    theme: cardTheme(own.theme),
    layout: cardLayout(own.layout),
    photos: (own.photos ?? []).slice(0, MOST_PHOTOS),
  };
}

/** The two screens of a visit on the lobby TV. */
export type TvScreenKind = "sambutan" | "terima-kasih";
/** Prototype rule: the welcome runs from 30 minutes before the visit to its end, the thanks for the hour after. The real TV only knows "today" so far. */
export const TV_LEAD_MIN = 30;
export const TV_THANKS_MIN = 60;
/** With no end time given, a visit is taken to last two hours for the TV. */
export const TV_DEFAULT_MIN = 120;
const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const minutesOf = (time: string) => { const [hour = 0, minute = 0] = time.split(":").map(Number); return hour * 60 + minute; };

/**
 * When each screen is on the lobby TV, as the day and the hours: Sambutan from half an hour before
 * the visit until it ends, Terima kasih for the hour after. `estimated` when no end time was given.
 */
export function tvTimes(visit: Visit): Record<TvScreenKind, { day: string; range: string }> & { estimated: boolean } {
  const start = minutesOf(visit.time);
  const estimated = !visit.endTime;
  const end = Math.min(24 * 60 - 1, estimated ? start + TV_DEFAULT_MIN : minutesOf(visit.endTime));
  const day = sayDay(visit.date);
  const range = (from: number, to: number) => `${sayTime(clock(Math.max(0, from)))} - ${sayTime(clock(Math.min(24 * 60 - 1, to)))}`;
  const { thanksOn, thanksMin } = tvOf(visit);
  return {
    sambutan: { day, range: range(start - TV_LEAD_MIN, end) },
    "terima-kasih": { day, range: thanksOn ? range(end, end + thanksMin) : "" },
    estimated,
  };
}

/**
 * The WhatsApp message to the GA team, kept short on purpose: what, when, who and the PIC, then a
 * line that the detail (the whole request form) is in the Hosting app. GA opens the link for the rest.
 */
export function gaMessage(visit: Visit): string {
  const people = headcount(visit);
  const who = visit.guests.length === 0 ? "" : ` · ${shortNames(visit)}`;
  return [
    `Dear team GA, mohon dibantu hosting untuk ${visit.title}.`,
    "",
    `${sayDay(visit.date)} · ${sayTimes(visit.time, visit.endTime)} · ${people} tamu${who}`,
    `PIC: ${visit.pic}`,
    "",
    `Cek detailnya di aplikasi Hosting: ${hostingLink(visit)}`,
  ].join("\n");
}
/** What GA cannot know yet from what was filled in (the optional parts of the request). */
export function gaMissing(visit: Visit): string[] {
  const missing: string[] = [];
  if (visit.guests.length === 0) missing.push("tamu");
  if (!visit.companions.trim()) missing.push("pendamping");
  if (!visit.purpose.trim()) missing.push("tujuan");
  if (!visit.firstVisit) missing.push("kunjungan pertama");
  if (!mealKeys(visit.meal).length && !visit.mealNote.trim()) missing.push("makanan");
  return missing;
}
/** The short heads-up when the guest is close ("tamunya 10 menit lagi sampai ya"). */
export const arrivalMessage = (visit: Visit) => `Tamu ${visit.guests.map(guest => guest.name).join(", ")} (${visit.title}) 10 menit lagi sampai ya.`;
/** WhatsApp with the text ready and no one chosen: the sender picks the GA group. */
export const shareLink = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
/** A WhatsApp group's invite link, the only kind that can be opened from outside (chat.whatsapp.com/...). */
export const isGaGroup = (link: string) => /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_-]{10,}\/?(\?.*)?$/.test(link.trim());
/**
 * To GA: the group GA/HR set in Admin, otherwise WhatsApp with the text ready and the sender picks
 * the group. A group link cannot carry text, so with a group the text is copied first (`prefilled` false).
 */
export function gaTarget(text: string, gaGroup: string): { href: string; prefilled: boolean } {
  return isGaGroup(gaGroup) ? { href: gaGroup.trim(), prefilled: false } : { href: shareLink(text), prefilled: true };
}

/** One guest's food answer as a line: "Vegetarian; Alergi: udang". Empty when they did not answer or need nothing. */
export const foodLine = (food: FoodAnswer | undefined): string => (food?.needs ?? [])
  .map(need => need === "allergy" ? `Alergi: ${food?.allergy?.trim() || "-"}` : need === "other" ? `Lainnya: ${food?.other?.trim() || "-"}` : dietaryAdminLabels[need]).join("; ");

/** Who answered the food question on the invitation, who has needs, and who is still silent (only the full invitation asks). */
export function foodAnswers(visit: Visit) {
  const asked = visit.minisite === "lengkap";
  const answered = visit.guests.filter(guest => guest.food);
  return { asked, answered, needs: answered.filter(guest => foodLine(guest.food)), silent: asked ? visit.guests.filter(guest => !guest.food) : [] };
}
