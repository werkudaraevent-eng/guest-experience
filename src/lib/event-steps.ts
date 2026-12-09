import { briefMealLabels, type HostingBrief } from "@/lib/hosting-brief";

/*
 * The step list of an event's Ringkasan page (8 Dec 2026). For hosting a visit: what is done and what comes next, read from the
 * event, its brief and its invitations. Pure: the page and the tests use the same function.
 */

export type StepId = "dasar" | "tamu" | "hosp" | "kirim" | "harih" | "setelah";
export type StepState = "done" | "now" | "todo" | "locked";
export type VisitStep = { id: StepId; title: string; state: StepState; summary: string; note?: string };
export type VisitInput = {
  event: { title: string; starts_at: string; venue_name: string; address: string; status: "draft" | "published" | "archived" | string };
  brief: Pick<HostingBrief, "guests" | "host_name" | "host_role" | "meals" | "meal_places">;
  invitations: { last_sent_at: string | null }[];
  photos: number;
};
export type VisitSummary = { steps: VisitStep[]; done: number; total: number; missing: string[]; sent: boolean; published: boolean };

const named = <T extends { name: string }>(list: T[]) => list.filter(item => item.name.trim());

/** Why the visit cannot be sent to guests yet, in the words an admin sees. Empty when it can. */
export function visitMissing({ event, brief }: Pick<VisitInput, "event" | "brief">): string[] {
  return [
    !event.title.trim() && "Nama kunjungan",
    !(event.venue_name.trim() || event.address.trim()) && "Tempat",
    !brief.host_name.trim() && "Yang mengundang (PIC)",
    named(brief.guests).length === 0 && "Minimal 1 tamu",
    event.status !== "published" && "Acara diterbitkan",
  ].filter(Boolean) as string[];
}

export function visitSummary(input: VisitInput, format: (iso: string) => string): VisitSummary {
  const { event, brief, invitations, photos } = input;
  const guests = named(brief.guests);
  const missing = visitMissing(input);
  const sentCount = invitations.filter(item => item.last_sent_at).length;
  const sent = sentCount > 0;
  const published = event.status === "published";
  const basics = !!event.title.trim() && !!(event.venue_name.trim() || event.address.trim()) && !!brief.host_name.trim();
  const hospitality = brief.meals.length > 0 && brief.meal_places.length > 0;
  const done = { dasar: basics, tamu: guests.length > 0, hosp: hospitality, kirim: sent };
  const order: StepId[] = ["dasar", "tamu", "hosp", "kirim"];
  const nowId = order.find(id => !done[id as keyof typeof done]);
  const state = (id: StepId): StepState => done[id as keyof typeof done] ? "done" : nowId === id ? "now" : "todo";
  const place = event.venue_name.trim() || event.address.trim();
  const lock = sent ? undefined : "Terbuka setelah undangan dikirim";
  const steps: VisitStep[] = [
    { id: "dasar", title: "Kunjungan", state: state("dasar"), summary: basics ? `${format(event.starts_at)} · ${place} · ${brief.host_name.trim()}` : "Nama, waktu, tempat, dan siapa yang mengundang" },
    { id: "tamu", title: "Tamu", state: state("tamu"), summary: guests.length ? guests.map(guest => guest.preferred.trim() || guest.name.trim()).join(", ") : "Tambah 1 sampai 10 tamu" },
    { id: "hosp", title: "Untuk hospitality", note: "disarankan", state: state("hosp"), summary: hospitality ? `${brief.meals.map(meal => briefMealLabels[meal]).join(", ")} · ${brief.meal_places.join(", ")}` : "Konsumsi, tempat makan, dan tujuan kunjungan" },
    { id: "kirim", title: "Kirim ke tamu", state: state("kirim"), summary: sent ? `${sentCount} dari ${invitations.length} tautan pribadi sudah dikirim` : missing.length ? `Kurang: ${missing.join(", ")}` : invitations.length ? `${invitations.length} tautan pribadi siap dikirim` : "Siap. Buat tautan pribadi lalu kirim." },
    { id: "harih", title: "Hari kunjungan", state: lock ? "locked" : "todo", summary: lock ?? "Tamu yang hadir dan foto kunjungan", note: photos ? `${photos} foto` : undefined },
    { id: "setelah", title: "Setelah kunjungan", state: lock ? "locked" : "todo", summary: lock ?? "Terima kasih, foto, dan survei dalam satu kiriman" },
  ];
  return { steps, done: order.filter(id => done[id as keyof typeof done]).length, total: order.length, missing, sent, published };
}

/** The checks before a visit can be sent, in the order they are shown. */
export const visitChecks = ["Nama kunjungan", "Tempat", "Yang mengundang (PIC)", "Minimal 1 tamu", "Acara diterbitkan"] as const;
