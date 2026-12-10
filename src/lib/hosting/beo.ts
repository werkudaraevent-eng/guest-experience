/*
 * Hosting (8 Dec 2026): the BEO (banquet event order) of a visit, for GA/HR to download. One
 * BEO only, complete (the visit, the guests, the background, the food and the room): the vendor
 * version was dropped from Hosting's admin on the owner's ask, GA hands on what the vendor needs
 * from it. The prototype makes plain text; the real app serves the PDF Journey Admin already
 * makes for an event.
 */
import type { BeoDocument, BeoTable } from "@/lib/beo-document";
import { DEFAULT_MEALS, mealLine, type MealOption } from "./meals";
import { GUEST_WORD, rsvpLine, foodAnswers, foodLine, formDate, sayTimes, type Visit } from "./visit";

export const BEO_WORD = "BEO";
export const BEO_HINT = "Satu BEO yang lengkap: kunjungan, tamu, latar, makanan, ruang, dan perlengkapan.";

const dash = (value: string | number | undefined) => String(value ?? "").trim() || "-";
const field = (label: string, value: string | number | undefined) => `${label.padEnd(24)}: ${dash(value)}`;
// A confirmed party counts as the guest said; before that, the company's number, or one person.
const headcount = (visit: Visit) => visit.guests.reduce((sum, guest) => sum + (guest.party ?? (visit.mode === "perusahaan" ? guest.people ?? 1 : 1)), 0);

/** `meals`: the options GA/HR keep, for the meal's name (10 Dec 2026); the built-in ones when not given. */
export function beoText(visit: Visit, meals: readonly MealOption[] = DEFAULT_MEALS): string {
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
    field("Makanan dan minuman", mealLine(visit, meals)), field("Yang disukai", d.preferences), field("Pantangan", d.personal),
    field("Minat dan obrolan", d.interests), field("Riwayat hubungan", d.relationHistory), field("Kenyamanan", d.comfort), "",
    "JAWABAN TAMU SOAL MAKANAN", ...(guestFood.length ? guestFood : ["-"]), "",
    "RUANG DAN PERLENGKAPAN",
    field("Ruang", d.venue), field("Perlengkapan", d.logistics),
  ].join("\n");
}

/** "Kunjungan PT Maju Bersama" → "beo-kunjungan-pt-maju-bersama.txt" (the PDF the real app serves ends in .pdf) */
export function beoFileName(visit: Visit, extension: "txt" | "pdf" = "txt"): string {
  const slug = visit.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "kunjungan";
  return `beo-${slug}.${extension}`;
}

/**
 * The same BEO as the page the PDF is drawn from (src/lib/server/beo-pdf.ts, the one Journey Admin
 * makes for an event): the numbers in boxes, then one table for each part. Empty answers are a dash,
 * so the sheet keeps its shape. `generated` is the time it was made, already written out.
 */
export function beoDocumentOf(visit: Visit, generated: string, meals: readonly MealOption[] = DEFAULT_MEALS): BeoDocument {
  const d = visit.details;
  const pairs = (rows: [string, string | number | undefined][]): BeoTable["rows"] => rows.map(([label, value]) => [label, dash(value)]);
  const answers = foodAnswers(visit);
  const replied = visit.guests.filter(guest => guest.rsvp === "ya").length;
  const declined = visit.guests.filter(guest => guest.rsvp === "tidak").length;
  const tables: BeoTable[] = [
    {
      title: visit.mode === "perusahaan" ? "Perusahaan" : "Tamu", columns: visit.mode === "perusahaan" ? ["Perusahaan", "Kontak", "Orang", "Konfirmasi"] : ["Nama", "Jabatan", "Nomor WhatsApp", "Konfirmasi"],
      rows: visit.guests.map(guest => visit.mode === "perusahaan"
        ? [guest.name, `${dash(guest.contact)} ${guest.phone}`.trim(), dash(guest.people), rsvpLine(guest) || GUEST_WORD[guest.state]]
        : [guest.name, dash(guest.position), guest.phone, rsvpLine(guest) || GUEST_WORD[guest.state]]),
      empty: "Belum ada tamu.",
    },
    { title: "Latar kunjungan", columns: ["Hal", "Isi"], empty: "", rows: pairs([
      ["Perusahaan tamu", visit.company], ["Hubungan", d.relation], ["Tujuan", visit.purpose], ["Kunjungan pertama", visit.firstVisit === "ya" ? "Ya" : visit.firstVisit === "tidak" ? "Tidak" : ""],
      ["Pendamping", visit.companions], ["Riwayat kerja sama", d.history], ["Agenda", d.agenda], ["Hasil diharapkan", d.outcome],
    ]) },
    { title: "Selera dan kenyamanan", columns: ["Hal", "Isi"], empty: "", rows: pairs([
      ["Makanan dan minuman", mealLine(visit, meals)], ["Yang disukai", d.preferences], ["Pantangan", d.personal], ["Minat dan obrolan", d.interests], ["Riwayat hubungan", d.relationHistory], ["Kenyamanan", d.comfort],
    ]) },
    {
      title: "Jawaban tamu soal makanan", columns: ["Tamu", "Jawaban"],
      note: answers.asked ? undefined : "Tamu belum ditanya (undangan bukan yang lengkap).",
      rows: !answers.asked ? [] : [
        ...answers.needs.map(guest => [guest.name, foodLine(guest.food)]),
        ...answers.answered.filter(guest => !answers.needs.some(item => item.id === guest.id)).map(guest => [guest.name, "Tanpa kebutuhan khusus"]),
        ...answers.silent.map(guest => [guest.name, "Belum menjawab"]),
      ],
      empty: answers.asked ? "Belum ada tamu." : "",
    },
    { title: "Ruang dan perlengkapan", columns: ["Hal", "Isi"], empty: "", rows: pairs([["Ruang", d.venue], ["Perlengkapan", d.logistics]]) },
  ];
  return {
    version: "internal", banner: "", title: visit.title,
    when: `${formDate(visit.date)}, ${sayTimes(visit.time, visit.endTime)} WIB`, place: visit.place,
    status: `Penanggung jawab ${visit.pic}`, generated,
    numbers: [
      { label: "Jumlah tamu", value: String(headcount(visit)), main: true },
      { label: "Konfirmasi hadir", value: String(replied), note: declined ? `${declined} tidak bisa hadir` : `dari ${visit.guests.length} undangan` },
      ...(answers.asked ? [{ label: "Jawaban makanan", value: `${answers.answered.length}/${visit.guests.length}`, note: `${answers.needs.length} kebutuhan khusus` }] : []),
    ],
    notes: "", tables, brief: null,
  };
}
