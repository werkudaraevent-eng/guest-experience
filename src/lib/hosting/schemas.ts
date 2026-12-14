import { z } from "zod";
import { GUEST_CODE } from "./code";
import { NO_DETAILS, type DetailKey } from "./fields";
import { waNumber } from "./visit";
import { MEAL_KEY, MEAL_LIMITS, MEAL_SET, NO_MEAL, joinMeals, settleMeals } from "./meals";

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
/** A meal option's key (meals.ts); whether it is still offered is checked against the options on the server (10 Dec 2026). */
const meal = z.string("Pilih makanan.").trim().regex(MEAL_SET, "Pilih makanan dari daftar.").transform(value => joinMeals(value.split(",")));

const detailKeys = Object.keys(NO_DETAILS) as DetailKey[];
/** Only the known keys, each a short text; an unknown key is dropped, never saved. */
export const detailsSchema = z.object(Object.fromEntries(detailKeys.map(key => [key, text(800, "Isian").optional()]))).partial();

export const guestSchema = z.object({
  name: text(150, "Nama").min(1, "Isi nama tamu."),
  phone: z.string("Isi nomor WhatsApp.").trim().refine(value => waNumber(value) !== null, "Nomor WhatsApp belum benar. Tulis seperti 0812 3456 7890."),
  contact: text(150, "Kontak").optional(),
  people: z.coerce.number("Jumlah orang harus angka.").int("Jumlah orang harus angka bulat.").min(1, "Jumlah orang minimal 1.").max(999, "Jumlah orang paling banyak 999.").optional(),
  position: text(150, "Jabatan").optional(),
});

export const createVisitSchema = z.object({
  title: text(150, "Nama kunjungan").min(1, "Isi nama kunjungan."),
  date: day, time: clock, endTime: optionalClock,
  place: text(200, "Tempat").optional(), pic: text(150, "Penanggung jawab").optional(),
  mode, minisite,
  guests: z.array(guestSchema, "Isi tamu.").min(1, "Isi paling sedikit satu tamu.").max(10, "Paling banyak 10 tamu dalam satu kunjungan."),
  carry: z.object({ company: text(150, "Perusahaan").default(""), firstVisit: firstVisit.default(""), details: detailsSchema.default({}) }).optional(),
}).refine(visit => visit.mode !== "perusahaan" || visit.guests.every(guest => guest.people !== undefined), { message: "Isi jumlah orang tiap perusahaan.", path: ["guests"] });
export type CreateVisitInput = z.infer<typeof createVisitSchema>;

/** The foto of the lobby TV is only an app address, never the picture itself (a data URL would sit in the table). */
const photoAddress = z.string().trim().max(500, "Alamat foto terlalu panjang.").refine(value => value === "" || /^(\/|https:\/\/)/.test(value), "Foto harus berupa alamat, bukan berkas.");

export const patchVisitSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("event"), title: text(150, "Nama acara").min(1, "Isi nama acara."), date: day, time: clock, endTime: optionalClock, place: text(200, "Tempat").min(1, "Isi tempat."), pic: text(150, "Penanggung jawab").min(1, "Isi penanggung jawab.") }),
  z.object({ kind: z.literal("extras"), purpose: text(500, "Tujuan").default(""), meal: meal.default("tidak"), mealNote: text(300, "Catatan makanan").default(""), companions: text(300, "Pendamping").default(""), company: text(150, "Perusahaan").default(""), firstVisit: firstVisit.default("") }),
  z.object({ kind: z.literal("details"), details: detailsSchema }),
  z.object({ kind: z.literal("tv"), tv: z.object({ design: z.enum(["werkudara", "foto", "polos"], "Pilih desain.").optional(), name: text(150, "Nama").optional(), note: text(150, "Baris di bawah nama").optional(), lead: z.string().max(64).optional(), thanksName: text(150, "Nama di kartu terima kasih").optional(), thanksNote: text(150, "Perusahaan di kartu terima kasih").optional(), thanks: text(300, "Ucapan").optional(), photo: photoAddress.optional(), thanksOn: z.boolean("Pilih aktif atau tidak.").optional(), theme: z.enum(["klasik", "casual", "corporate"], "Pilih tema.").optional(), layout: z.enum(["tunggal", "tengah", "kolase2", "kolase3", "kolase4"], "Pilih tata letak.").optional(), photos: z.array(z.object({ src: photoAddress, x: z.number().min(0).max(100), y: z.number().min(0).max(100) })).max(4, "Paling banyak empat foto.").optional(), thanksMin: z.number("Lama harus berupa angka.").int("Lama harus bilangan bulat.").min(5, "Lama paling sedikit 5 menit.").max(60, "Lama paling lama 1 jam.").optional() }) }),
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
/** The photos a person chose in a sheet and then did not keep (the sheet was closed, or the photo was replaced): to be removed if nothing uses them. */
export const discardPhotosSchema = z.object({ srcs: z.array(z.string().max(500)).min(1, "Tidak ada foto.").max(12, "Terlalu banyak foto sekaligus.") });
export type DiscardPhotosInput = z.infer<typeof discardPhotosSchema>;

export const settingsSchema = z.object({
  gaGroup: z.string().trim().max(200, "Link grup terlalu panjang.").refine(value => value === "" || /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9_-]{10,}$/.test(value), "Pakai link undangan grup WhatsApp (https://chat.whatsapp.com/...)."),
  relations: list("Hubungan"), venues: list("Ruang"),
  /** 10 Dec 2026, both optional so an app opened before the change still saves the rest: absent = kept as they are. */
  meals: z.array(z.object({
    key: z.string().trim().regex(MEAL_KEY, "Kunci pilihan makanan tidak sesuai.").optional(),
    name: text(MEAL_LIMITS.name, "Nama makanan").min(1, "Nama makanan tidak boleh kosong."),
    description: text(MEAL_LIMITS.description, "Keterangan makanan").default(""),
  }), "Pilihan makanan harus berupa daftar.").min(1, "Isi paling sedikit satu pilihan makanan.").max(MEAL_LIMITS.count, `Pilihan makanan paling banyak ${MEAL_LIMITS.count}.`)
    .refine(list => list.some(item => item.key === NO_MEAL), "Pilihan Tanpa makanan tidak bisa dihapus.")
    .transform(settleMeals).optional(),
  venueRooms: z.array(z.uuid("Ruang tidak dikenal."), "Ruang harus berupa daftar.").max(60, "Ruang paling banyak 60.").transform(ids => [...new Set(ids)]).optional(),
});
export type SettingsInput = z.infer<typeof settingsSchema>;

/** GET /api/hosting/rooms: the rooms, and with a date and a start time the bookings of the visit's hours (10 Dec 2026). */
export const roomsQuerySchema = z.object({ date: day.optional(), time: clock.optional(), end: optionalClock })
  .refine(query => !query.date === !query.time, "Isi tanggal dan jam bersama.");
export type RoomsQuery = z.infer<typeof roomsQuerySchema>;

/* The key to a guest's own invitation page (/k/<key>): the short address (maju1012-k7q2mx) or the long token it replaced (32 lower-case hex), which still opens. */
export const guestTokenSchema = z.string("Alamat undangan tidak dikenal.").regex(new RegExp(`^(?:[0-9a-f]{32}|${GUEST_CODE.source.slice(1, -1)})$`), "Alamat undangan tidak dikenal.");
