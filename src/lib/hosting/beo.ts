/*
 * Hosting (8 Dec 2026): the BEO (banquet event order) of a visit, for GA/HR to download. One
 * BEO only, complete (the visit, the guests, the background, the food and the room): the vendor
 * version was dropped from Hosting's admin on the owner's ask, GA hands on what the vendor needs
 * from it. The prototype makes plain text; the real app serves the PDF Journey Admin already
 * makes for an event.
 */
import { MEAL_WORD, foodAnswers, foodLine, formDate, sayTimes, type Visit } from "./visit";

export const BEO_WORD = "BEO";
export const BEO_HINT = "Satu BEO yang lengkap: kunjungan, tamu, latar, makanan, ruang, dan perlengkapan.";

const dash = (value: string | number | undefined) => String(value ?? "").trim() || "-";
const field = (label: string, value: string | number | undefined) => `${label.padEnd(24)}: ${dash(value)}`;
const headcount = (visit: Visit) => visit.guests.reduce((sum, guest) => sum + (visit.mode === "perusahaan" ? guest.people ?? 1 : 1), 0);
const food = (visit: Visit) => [visit.meal === "tidak" ? "" : MEAL_WORD[visit.meal], visit.mealNote].filter(Boolean).join(", ");

export function beoText(visit: Visit): string {
  const d = visit.details;
  const head = [
    "BEO KUNJUNGAN", visit.title, "",
    field("Tanggal", formDate(visit.date)), field("Waktu", sayTimes(visit.time, visit.endTime)), field("Tempat", visit.place),
    field("Jumlah tamu", headcount(visit)), field("Penanggung jawab", visit.pic),
  ];
  const guests = visit.guests.map((guest, index) => visit.mode === "perusahaan"
    ? `${index + 1}. ${guest.name}${guest.people ? ` (${guest.people} orang)` : ""}, kontak ${dash(guest.contact)} ${guest.phone}`
    : `${index + 1}. ${guest.name}${guest.position ? `, ${guest.position}` : ""} (${guest.phone})`);
  const answers = foodAnswers(visit);
  const guestFood = !answers.asked ? ["Tamu belum ditanya (undangan bukan yang lengkap)."] : [
    ...answers.needs.map(guest => `- ${guest.name}: ${foodLine(guest.food)}`),
    ...(answers.answered.length > answers.needs.length ? [`- ${answers.answered.length - answers.needs.length} tamu menjawab: tanpa kebutuhan khusus`] : []),
    ...(answers.silent.length ? [`- Belum menjawab: ${answers.silent.map(guest => guest.name).join(", ")}`] : []),
  ];
  return [
    ...head, field("Perusahaan tamu", visit.company), "",
    visit.mode === "perusahaan" ? "PERUSAHAAN" : "TAMU", ...(guests.length ? guests : ["-"]), "",
    "LATAR KUNJUNGAN",
    field("Hubungan", d.relation), field("Tujuan", visit.purpose), field("Kunjungan pertama", visit.firstVisit === "ya" ? "Ya" : visit.firstVisit === "tidak" ? "Tidak" : ""),
    field("Pendamping", visit.companions), field("Riwayat kerja sama", d.history), field("Agenda", d.agenda), field("Hasil diharapkan", d.outcome), "",
    "SELERA DAN KENYAMANAN",
    field("Makanan dan minuman", food(visit)), field("Yang disukai", d.preferences), field("Pantangan", d.personal),
    field("Minat dan obrolan", d.interests), field("Riwayat hubungan", d.relationHistory), field("Kenyamanan", d.comfort), "",
    "JAWABAN TAMU SOAL MAKANAN", ...(guestFood.length ? guestFood : ["-"]), "",
    "RUANG DAN PERLENGKAPAN",
    field("Ruang", d.venue), field("Perlengkapan", d.logistics),
  ].join("\n");
}

/** "Kunjungan PT Maju Bersama" → "beo-kunjungan-pt-maju-bersama.txt" */
export function beoFileName(visit: Visit): string {
  const slug = visit.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "kunjungan";
  return `beo-${slug}.txt`;
}
