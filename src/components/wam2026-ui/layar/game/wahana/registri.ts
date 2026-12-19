import type { EntriLayar } from "../../tipe";
import { RUTE } from "../../rute";
import {
  AmbilSlotLayar,
  BonusJelajahLayar,
  BonusKompakLayar,
  DaftarWahanaLayar,
  DitinjauBuktiLayar,
  DitolakBuktiLayar,
  FotokanTemanLayar,
  MemeriksaBuktiLayar,
  PratinjauBuktiLayar,
  SahBuktiLayar,
  SlotmuLayar,
} from "./DaftarWahana";
import { KameraBuktiLayar, KameraTemanLayar } from "./KameraWahana";
import { AturanWahanaLayar, PembukaWahanaLayar } from "./PembukaWahana";

/**
 * Registri tantangan Wahana Jatim Park 1 (halaman 23), peserta Hari 3. Satu halaman daftar; sheet dibuka di
 * halaman itu, rute sheet di bawah hanya titik masuk langsung per frame. Kartu Beranda (77679) ada di
 * KartuBerandaWahana.tsx dan tidak didaftarkan. Frame panitia (78784, 78904) tidak di sini.
 */
const W = RUTE.wahana;
const FT = "flying-tornado";

function e(pola: string, judul: string, komponen: EntriLayar["komponen"], frame: string, contoh?: string): EntriLayar {
  return { pola, judul, peran: ["peserta"], tab: null, komponen, frame, keadaan: "hari-3", ...(contoh ? { contoh } : {}) };
}

export const LAYAR_WAHANA: EntriLayar[] = [
  e(W, "Wahana · Pembuka", PembukaWahanaLayar, "78637"),
  e(`${W}/aturan`, "Wahana · Rincian aturan", AturanWahanaLayar, "116488"),
  e(`${W}/daftar`, "Wahana · Daftar dan skor tim", DaftarWahanaLayar, "77747"),
  e(`${W}/daftar/bonus-jelajah`, "Wahana · Info bonus jelajah", BonusJelajahLayar, "116941"),
  e(`${W}/daftar/bonus-kompak`, "Wahana · Info bonus kompak", BonusKompakLayar, "116859"),
  e(`${W}/daftar/ambil-slot`, "Wahana · Ambil slot", AmbilSlotLayar, "78014"),
  e(`${W}/daftar/slotmu`, "Wahana · Slotmu, foto atau lepas", SlotmuLayar, "78078"),
  e(`${W}/daftar/fotokan-teman`, "Wahana · Fotokan teman", FotokanTemanLayar, "78578"),
  e(`${W}/kamera/:wahana`, "Wahana · Kamera bukti", KameraBuktiLayar, "78307", `${W}/kamera/${FT}`),
  e(`${W}/kamera/:wahana/untuk/:teman`, "Wahana · Kamera untuk teman", KameraTemanLayar, "117353", `${W}/kamera/froggy/untuk/nadia`),
  e(`${W}/daftar/bukti/:wahana`, "Wahana · Pratinjau bukti", PratinjauBuktiLayar, "78340", `${W}/daftar/bukti/${FT}`),
  e(`${W}/daftar/bukti/:wahana/memeriksa`, "Wahana · Memeriksa foto", MemeriksaBuktiLayar, "117464", `${W}/daftar/bukti/${FT}/memeriksa`),
  e(`${W}/daftar/bukti/:wahana/sah`, "Wahana · Sah, skor tim naik", SahBuktiLayar, "78259", `${W}/daftar/bukti/${FT}/sah`),
  e(`${W}/daftar/bukti/:wahana/ditolak`, "Wahana · Ditolak, foto ulang", DitolakBuktiLayar, "78153", `${W}/daftar/bukti/${FT}/ditolak`),
  e(`${W}/daftar/bukti/:wahana/ditinjau`, "Wahana · Ditinjau panitia", DitinjauBuktiLayar, "78210", `${W}/daftar/bukti/froggy/ditinjau`),
];
