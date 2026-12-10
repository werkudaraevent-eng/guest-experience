/*
 * Hosting (8 Dec 2026): the detail GA asks for on a visit beyond the basics, in the words of the
 * request form people already fill in. One list drives the sheet that edits it, the summary rows
 * and the WhatsApp message to GA, so a field is added in one place. Every one is optional.
 */

import { DEFAULT_MEALS, type MealOption } from "./meals";

export type DetailKey = "relation" | "history" | "agenda" | "outcome" | "preferences" | "personal" | "interests" | "relationHistory" | "comfort" | "venue" | "logistics";
export type Details = Record<DetailKey, string>;
export const NO_DETAILS: Details = { relation: "", history: "", agenda: "", outcome: "", preferences: "", personal: "", interests: "", relationHistory: "", comfort: "", venue: "", logistics: "" };

/** Short answers can be picked from a list that GA/HR keeps (see HostingOptions); the person may still type their own. */
export type FieldDef = { key: DetailKey; label: string; gaLabel: string; hint: string; kind: "text" | "area"; choices?: "relations" | "venues" };
export type SectionId = "latar" | "selera" | "ruang";
export type Section = { id: SectionId; title: string; lead: string; fields: FieldDef[] };

export const SECTIONS: Section[] = [
  { id: "latar", title: "Latar kunjungan", lead: "Siapa tamu ini bagi Werkudara dan apa yang dibahas.", fields: [
    { key: "relation", label: "Hubungan dengan Werkudara", gaLabel: "Hubungan dengan Werkudara (Partner/Rekanan)", hint: "Pilih atau tulis sendiri", kind: "text", choices: "relations" },
    { key: "history", label: "Riwayat kerja sama", gaLabel: "Previous Interactions or Projects", hint: "Mis. Pernah menggarap acara tahun lalu", kind: "area" },
    { key: "agenda", label: "Agenda yang dibahas", gaLabel: "Agenda/project yang sedang dibahas", hint: "Mis. Rencana acara akhir tahun", kind: "area" },
    { key: "outcome", label: "Hasil yang diharapkan", gaLabel: "Outcome yang diharapkan", hint: "Mis. Sepakat jadwal survei lokasi", kind: "area" },
  ] },
  { id: "selera", title: "Selera dan kenyamanan tamu", lead: "Supaya tim GA bisa menyambut dengan pas. Isi yang diketahui saja.", fields: [
    { key: "preferences", label: "Makanan dan minuman yang disukai", gaLabel: "Known Preferences (Food/Drink/Dietary)", hint: "Mis. Kopi hitam, tidak makan pedas", kind: "area" },
    { key: "personal", label: "Pantangan atau catatan pribadi", gaLabel: "Personal/Dietary Reference", hint: "Mis. Vegetarian, alergi kacang", kind: "area" },
    { key: "interests", label: "Minat dan bahan obrolan", gaLabel: "Interests and Conversation Topics", hint: "Mis. Suka bersepeda dan fotografi", kind: "area" },
    { key: "relationHistory", label: "Riwayat hubungan", gaLabel: "Relationship History", hint: "Mis. Sudah kenal dekat dengan tim sejak 2023", kind: "area" },
    { key: "comfort", label: "Kebutuhan kenyamanan", gaLabel: "Hospitality and Comfort Needs", hint: "Mis. Butuh kursi tanpa tangga, ruang ber-AC", kind: "area" },
  ] },
  { id: "ruang", title: "Ruang dan perlengkapan", lead: "Ruang yang diminta dan apa yang perlu disiapkan di dalamnya.", fields: [
    { key: "venue", label: "Ruang yang diminta", gaLabel: "Venue Request", hint: "Pilih atau tulis sendiri", kind: "text", choices: "venues" },
    { key: "logistics", label: "Kebutuhan perlengkapan", gaLabel: "Logistical Needs", hint: "Mis. Setup muat 11 orang dengan TV", kind: "area" },
  ] },
];
export const ALL_FIELDS: FieldDef[] = SECTIONS.flatMap(section => section.fields);

/** The choices GA/HR keeps for the short answers (the admin edits them; these are what a new install starts with). */
export type HostingOptions = {
  relations: string[];
  /** Places typed by hand (hosting_settings.venues); since 10 Dec 2026 the places outside the floor plan, offered beside its rooms. */
  venues: string[];
  /** The GA team's WhatsApp group invite link; empty means the sender picks the group in WhatsApp. */
  gaGroup: string;
  /** What GA can serve, in the order shown (10 Dec 2026, meals.ts); "no meal" is always one of them. */
  meals: MealOption[];
  /** The rooms of the office floor plan (pw_rooms ids) guests may be given (10 Dec 2026); none ticked = the typed list only. */
  venueRooms: string[];
};
export const DEFAULT_OPTIONS: HostingOptions = { relations: ["Klien", "Calon klien", "Partner", "Rekanan", "Lainnya"], venues: ["Limasan"], gaGroup: "", meals: DEFAULT_MEALS, venueRooms: [] };

/** How many fields of a section are filled in, for the one-line summary under it. */
export function sectionProgress(details: Details, section: Section): { filled: number; total: number } {
  return { filled: section.fields.filter(field => details[field.key].trim() !== "").length, total: section.fields.length };
}
export const sectionSummary = (details: Details, section: Section) => {
  const { filled, total } = sectionProgress(details, section);
  return filled === 0 ? "Belum diisi" : filled === total ? "Lengkap" : `${filled} dari ${total} terisi`;
};
