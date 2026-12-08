/*
 * Hosting (8 Dec 2026): the BEO (banquet event order) of a visit, for GA/HR to download. Two
 * versions, as in Journey's real BEO: "lengkap" for the team (everything known about the visit
 * and the guests) and "penyedia" for a vendor such as the caterer (what to prepare, not who the
 * guests are or what the deal is). The prototype makes plain text; the real app serves the PDF
 * Journey Admin already makes for an event.
 */
import { MEAL_WORD, formDate, sayTimes, type Visit } from "./visit";

export type BeoKind = "lengkap" | "penyedia";
export const BEO_WORD: Record<BeoKind, string> = { lengkap: "BEO lengkap", penyedia: "BEO untuk penyedia" };
export const BEO_HINT: Record<BeoKind, string> = {
  lengkap: "Untuk tim sendiri: tamu, latar, dan semua catatan.",
  penyedia: "Untuk katering atau vendor: apa yang disiapkan, tanpa nama tamu dan urusan kerja sama.",
};

const dash = (value: string | number | undefined) => String(value ?? "").trim() || "-";
const field = (label: string, value: string | number | undefined) => `${label.padEnd(24)}: ${dash(value)}`;
const headcount = (visit: Visit) => visit.guests.reduce((sum, guest) => sum + (visit.mode === "perusahaan" ? guest.people ?? 1 : 1), 0);
const food = (visit: Visit) => [visit.meal === "tidak" ? "" : MEAL_WORD[visit.meal], visit.mealNote].filter(Boolean).join(", ");

export function beoText(visit: Visit, kind: BeoKind): string {
  const d = visit.details;
  const head = [
    "BEO KUNJUNGAN", visit.title, "",
    field("Tanggal", formDate(visit.date)), field("Waktu", sayTimes(visit.time, visit.endTime)), field("Tempat", visit.place),
    field("Jumlah tamu", headcount(visit)), field("Penanggung jawab", visit.pic),
  ];
  if (kind === "penyedia") return [
    ...head, "",
    "YANG DISIAPKAN",
    field("Ruang", d.venue), field("Perlengkapan", d.logistics),
    field("Makanan dan minuman", food(visit)), field("Selera dan pantangan", [d.preferences, d.personal].filter(value => value.trim()).join("; ")),
    field("Kenyamanan tamu", d.comfort),
  ].join("\n");
  const guests = visit.guests.map((guest, index) => visit.mode === "perusahaan"
    ? `${index + 1}. ${guest.name}${guest.people ? ` (${guest.people} orang)` : ""}, kontak ${dash(guest.contact)} ${guest.phone}`
    : `${index + 1}. ${guest.name}${guest.position ? `, ${guest.position}` : ""} (${guest.phone})`);
  return [
    ...head, field("Perusahaan tamu", visit.company), "",
    visit.mode === "perusahaan" ? "PERUSAHAAN" : "TAMU", ...(guests.length ? guests : ["-"]), "",
    "LATAR KUNJUNGAN",
    field("Hubungan", d.relation), field("Tujuan", visit.purpose), field("Kunjungan pertama", visit.firstVisit === "ya" ? "Ya" : visit.firstVisit === "tidak" ? "Tidak" : ""),
    field("Pendamping", visit.companions), field("Riwayat kerja sama", d.history), field("Agenda", d.agenda), field("Hasil diharapkan", d.outcome), "",
    "SELERA DAN KENYAMANAN",
    field("Makanan dan minuman", food(visit)), field("Yang disukai", d.preferences), field("Pantangan", d.personal),
    field("Minat dan obrolan", d.interests), field("Riwayat hubungan", d.relationHistory), field("Kenyamanan", d.comfort), "",
    "RUANG DAN PERLENGKAPAN",
    field("Ruang", d.venue), field("Perlengkapan", d.logistics),
  ].join("\n");
}

/** "Kunjungan PT Maju Bersama" → "beo-kunjungan-pt-maju-bersama-lengkap.txt" */
export function beoFileName(visit: Visit, kind: BeoKind): string {
  const slug = visit.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "kunjungan";
  return `beo-${slug}-${kind}.txt`;
}
