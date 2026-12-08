import { z } from "zod";
import { NO_DETAILS, type DetailKey } from "./fields";
import { waNumber } from "./visit";

/*
 * What the Hosting APIs take (8 Dec 2026). The messages are for the person at the phone, in
 * Indonesian. The server trusts none of the client's own checks (draftMissing in visit.ts only
 * helps the form): this is the last word before the database.
 */

const text = (max: number, what: string) => z.string(`${what} harus berupa teks.`).trim().max(max, `${what} terlalu panjang (paling banyak ${max} huruf).`);
const day = z.string("Pilih tanggal.").regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak sesuai.").refine(value => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "Tanggal tidak sesuai.");
const clock = z.string("Isi jam.").regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Jam tidak sesuai, tulis seperti 10:00.");
const optionalClock = z.union([z.literal(""), clock]).default("");
const mode = z.enum(["orang", "perusahaan"], "Pilih cara mengisi tamu.");
const minisite = z.enum(["tidak", "panduan", "lengkap"], "Pilih halaman undangan.");
const firstVisit = z.enum(["", "ya", "tidak"], "Pilih ya atau tidak.");
const meal = z.enum(["tidak", "kopi", "siang"], "Pilih makanan.");

const detailKeys = Object.keys(NO_DETAILS) as DetailKey[];
/** Only the known keys, each a short text; an unknown key is dropped, never saved. */
export const detailsSchema = z.object(Object.fromEntries(detailKeys.map(key => [key, text(800, "Isian").optional()]))).partial();

export const guestSchema = z.object({
  name: text(150, "Nama").min(1, "Isi nama tamu."),
  phone: z.string("Isi nomor WhatsApp.").trim().refine(value => waNumber(value) !== null, "Nomor WhatsApp belum benar. Tulis seperti 0812 3456 7890."),
  contact: text(150, "Kontak").optional(),
  people: z.coerce.number("Jumlah orang harus angka.").int("Jumlah orang harus angka bulat.").min(1, "Jumlah orang minimal 1.").max(500, "Jumlah orang terlalu besar.").optional(),
  position: text(150, "Jabatan").optional(),
});

export const createVisitSchema = z.object({
  title: text(150, "Nama acara").min(1, "Isi nama acara."),
  date: day, time: clock, endTime: optionalClock,
  place: text(200, "Tempat").optional(), pic: text(150, "Penanggung jawab").optional(),
  mode, minisite,
  guests: z.array(guestSchema, "Isi tamu.").min(1, "Isi paling sedikit satu tamu.").max(10, "Paling banyak 10 tamu dalam satu kunjungan."),
  carry: z.object({ company: text(150, "Perusahaan").default(""), firstVisit: firstVisit.default(""), details: detailsSchema.default({}) }).optional(),
});
export type CreateVisitInput = z.infer<typeof createVisitSchema>;

/** The foto of the lobby TV is only an app address, never the picture itself (a data URL would sit in the table). */
const photoAddress = z.string().trim().max(500, "Alamat foto terlalu panjang.").refine(value => value === "" || /^(\/|https:\/\/)/.test(value), "Foto harus berupa alamat, bukan berkas.");

export const patchVisitSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("event"), title: text(150, "Nama acara").min(1, "Isi nama acara."), date: day, time: clock, endTime: optionalClock, place: text(200, "Tempat").min(1, "Isi tempat."), pic: text(150, "Penanggung jawab").min(1, "Isi penanggung jawab.") }),
  z.object({ kind: z.literal("extras"), purpose: text(500, "Tujuan").default(""), meal: meal.default("tidak"), mealNote: text(300, "Catatan makanan").default(""), companions: text(300, "Pendamping").default(""), company: text(150, "Perusahaan").default(""), firstVisit: firstVisit.default("") }),
  z.object({ kind: z.literal("details"), details: detailsSchema }),
  z.object({ kind: z.literal("tv"), tv: z.object({ design: z.enum(["werkudara", "foto", "polos"], "Pilih desain.").optional(), name: text(150, "Nama").optional(), note: text(150, "Baris di bawah nama").optional(), thanks: text(300, "Ucapan").optional(), photo: photoAddress.optional() }) }),
  z.object({ kind: z.literal("minisite"), minisite }),
  z.object({ kind: z.literal("ga") }),
  z.object({ kind: z.literal("cancel") }),
  z.object({ kind: z.literal("guest-sent"), guestId: z.uuid("Tamu tidak dikenal.") }),
  z.object({ kind: z.literal("guest-arrived"), guestId: z.uuid("Tamu tidak dikenal.") }),
  z.object({ kind: z.literal("guest-remove"), guestId: z.uuid("Tamu tidak dikenal.") }),
  z.object({ kind: z.literal("guest-add"), guest: guestSchema }),
]);
export type PatchVisitInput = z.infer<typeof patchVisitSchema>;

const list = (what: string) => z.array(text(60, what).min(1, `${what} tidak boleh kosong.`), `${what} harus berupa daftar.`).max(20, `${what} paling banyak 20.`);
export const settingsSchema = z.object({
  gaGroup: z.string().trim().max(200, "Link grup terlalu panjang.").refine(value => value === "" || /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_-]{10,}$/.test(value), "Pakai link undangan grup WhatsApp (https://chat.whatsapp.com/...)."),
  relations: list("Hubungan"), venues: list("Ruang"),
});
export type SettingsInput = z.infer<typeof settingsSchema>;

/* What a guest sends from their own invitation page (/k/<token>): no sign-in, the token is the key. */
export const guestTokenSchema = z.string("Alamat undangan tidak dikenal.").regex(/^[0-9a-f]{32}$/, "Alamat undangan tidak dikenal.");
const dietary = z.enum(["vegetarian", "allergy", "other"], "Pilihan makanan tidak dikenal.");
export const foodAnswerSchema = z.object({
  needs: z.array(dietary).max(3, "Pilihan makanan terlalu banyak.").transform(list => [...new Set(list)]),
  allergy: text(150, "Alergi").optional(),
  other: text(150, "Makanan lainnya").optional(),
}).superRefine((value, ctx) => {
  if (value.needs.includes("allergy") && !value.allergy) ctx.addIssue({ code: "custom", path: ["allergy"], message: "Tulis alergi apa." });
  if (value.needs.includes("other") && !value.other) ctx.addIssue({ code: "custom", path: ["other"], message: "Tulis makanan apa." });
}).transform(value => ({
  needs: value.needs,
  ...(value.needs.includes("allergy") && value.allergy ? { allergy: value.allergy } : {}),
  ...(value.needs.includes("other") && value.other ? { other: value.other } : {}),
}));
export const guestAnswerSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("open") }),
  z.object({ kind: z.literal("rsvp"), answer: z.enum(["ya", "tidak"], "Pilih bisa hadir atau tidak.") }),
  z.object({ kind: z.literal("food"), food: foodAnswerSchema }),
]);
export type GuestAnswerInput = z.infer<typeof guestAnswerSchema>;
