import type { EntriAdmin } from "../../tipe";
import { GtsDaftar } from "./GtsDaftar";
import { GtsSlot } from "./GtsSlot";
import { KaraokeDaftar } from "./KaraokeDaftar";
import { KuisDaftar } from "./KuisDaftar";
import { KuisDetail } from "./KuisDetail";

/** Bagian registri admin untuk subfolder modul-kuis-spot-karaoke. Digabung di ../registri.ts. Halaman desain 34 dan 34b. */

const KUIS = "modul-acara/kuis-live";
const KUIS_DETAIL = `${KUIS}/:id`;
const KUIS_CONTOH = `${KUIS}/kuis-wam-2026`;
const GTS = "modul-acara/guess-the-spot";
const GTS_SLOT = `${GTS}/slot/:sesi`;
const GTS_SLOT_CONTOH = `${GTS}/slot/1`;
const KARAOKE = "modul-acara/karaoke-battle";

export const LAYAR_MODUL_A: EntriAdmin[] = [
  // Kuis live (34)
  { pola: KUIS, judul: "Kuis live · Daftar", komponen: KuisDaftar, frame: "65660", menu: { grup: "UNTUK PESERTA", label: "Modul acara" } },
  { pola: KUIS, judul: "Kuis live · Kosong dan modul mati", komponen: KuisDaftar, frame: "65756", contoh: `${KUIS}?keadaan=kosong` },
  { pola: KUIS_DETAIL, judul: "Kuis live · Detail soal", komponen: KuisDetail, frame: "65822", contoh: KUIS_CONTOH },
  { pola: KUIS_DETAIL, judul: "Kuis live · Ubah soal", komponen: KuisDetail, frame: "66298", contoh: `${KUIS_CONTOH}?keadaan=ubah-soal` },
  { pola: KUIS_DETAIL, judul: "Kuis live · Detail pengendali dan layar", komponen: KuisDetail, frame: "66851", contoh: `${KUIS_CONTOH}?keadaan=pengendali` },
  { pola: KUIS_DETAIL, judul: "Kuis live · Hasil permainan", komponen: KuisDetail, frame: "66972", contoh: `${KUIS_CONTOH}?keadaan=hasil` },
  { pola: KUIS_DETAIL, judul: "Kuis live · Hapus kuis", komponen: KuisDetail, frame: "67120", contoh: `${KUIS_CONTOH}?keadaan=hapus` },

  // Guess the Spot (34b)
  { pola: GTS, judul: "Guess the Spot · Daftar", komponen: GtsDaftar, frame: "91827" },
  { pola: GTS, judul: "Guess the Spot · Ubah spot", komponen: GtsDaftar, frame: "92068", contoh: `${GTS}?keadaan=ubah` },
  { pola: GTS, judul: "Guess the Spot · Gagal simpan", komponen: GtsDaftar, frame: "93744", contoh: `${GTS}?keadaan=gagal-simpan` },
  { pola: GTS, judul: "Guess the Spot · Hapus diblok", komponen: GtsDaftar, frame: "93032", contoh: `${GTS}?keadaan=hapus-diblok` },
  { pola: GTS, judul: "Guess the Spot · Hapus spot", komponen: GtsDaftar, frame: "93283", contoh: `${GTS}?keadaan=hapus` },
  { pola: GTS, judul: "Guess the Spot · Kosong", komponen: GtsDaftar, frame: "93534", contoh: `${GTS}?keadaan=kosong` },
  { pola: GTS, judul: "Guess the Spot · Memuat", komponen: GtsDaftar, frame: "93636", contoh: `${GTS}?keadaan=memuat` },
  { pola: GTS_SLOT, judul: "Guess the Spot · Slot sesi", komponen: GtsSlot, frame: "92459", contoh: GTS_SLOT_CONTOH },
  { pola: GTS_SLOT, judul: "Guess the Spot · Slot kosong", komponen: GtsSlot, frame: "102338", contoh: `${GTS_SLOT_CONTOH}?keadaan=kosong` },
  { pola: GTS_SLOT, judul: "Guess the Spot · Kosongkan slot", komponen: GtsSlot, frame: "102136", contoh: `${GTS_SLOT_CONTOH}?keadaan=kosongkan` },
  { pola: GTS_SLOT, judul: "Guess the Spot · Poin dan target", komponen: GtsSlot, frame: "92676", contoh: `${GTS_SLOT_CONTOH}?keadaan=poin` },
  { pola: GTS_SLOT, judul: "Guess the Spot · Unggah foto satu slot", komponen: GtsSlot, frame: "102540", contoh: `${GTS_SLOT_CONTOH}?keadaan=unggah` },
  { pola: GTS_SLOT, judul: "Guess the Spot · Unggah banyak, progres", komponen: GtsSlot, frame: "102792", contoh: `${GTS_SLOT_CONTOH}?keadaan=unggah-progres` },
  { pola: GTS_SLOT, judul: "Guess the Spot · Unggah gagal dan coba lagi", komponen: GtsSlot, frame: "103044", contoh: `${GTS_SLOT_CONTOH}?keadaan=unggah-gagal` },
  { pola: GTS_SLOT, judul: "Guess the Spot · Ubah slot", komponen: GtsSlot, frame: "101884", contoh: `${GTS_SLOT_CONTOH}?keadaan=ubah` },

  // Karaoke Battle (34b)
  { pola: KARAOKE, judul: "Karaoke Battle · Daftar", komponen: KaraokeDaftar, frame: "94140" },
  { pola: KARAOKE, judul: "Karaoke Battle · Ubah penampilan", komponen: KaraokeDaftar, frame: "94367", contoh: `${KARAOKE}?keadaan=ubah` },
  { pola: KARAOKE, judul: "Karaoke Battle · Juri BOD", komponen: KaraokeDaftar, frame: "94718", contoh: `${KARAOKE}?keadaan=juri` },
  { pola: KARAOKE, judul: "Karaoke Battle · Hapus penampilan", komponen: KaraokeDaftar, frame: "95076", contoh: `${KARAOKE}?keadaan=hapus` },
  { pola: KARAOKE, judul: "Karaoke Battle · Kosong", komponen: KaraokeDaftar, frame: "95313", contoh: `${KARAOKE}?keadaan=kosong` },
];
