import type { IdKelompok } from "./types";
import type { InfoGame, KeadaanGame, LayarGame, SkorKelompok } from "./game-tipe";

/*
 * Game 4 Wahana Jatim Park 1: Hari 3, 09.00 sampai 13.00, slot wahana dan foto bukti.
 * Sumber: desain 23 Wahana Jatim Park 1, 09 Detail sesi, 34b Admin game, 24 Klasemen.
 * Keadaan contoh 10.45, peserta contoh Dimas: Paralayang 413 poin tim, 17 wahana sah, rata-rata 338 dari 10 anggota + 75 bonus jelajah.
 * Jumlah slot 3 per wahana untuk tiap kelompok masih DRAF.
 */

// 123510 Detail sesi game, 78637 P02a Pembuka, 116488 P02b rincian aturan
export const WAHANA_INFO: InfoGame = {
  id: "wahana",
  nama: "Wahana Jatim Park 1",
  nomor: 4,
  sesi: ["h3-wahana"],
  waktu: "Kam, 7 Jan · 09.00 sampai 13.00",
  tempat: "Jatim Park 1",
  judul: "Naik wahana, kumpulkan poin tim",
  ringkas: "Hari 3, 09.00 sampai 13.00. Tiap orang maksimal 3 wahana berbeda.",
  aturan: [
    "Ambil slot wahana. Slot tiap wahana terbatas untuk timmu.",
    "Titip HP-mu ke teman. Ia memotretmu dari luar pagar saat kamu sudah duduk dengan pengaman.",
    "Foto sah, poin masuk. Makin ekstrem wahananya, makin besar poinnya.",
  ],
  draf: ["Jumlah slot 3 per wahana untuk tiap kelompok masih DRAF."],
  kelompokContoh: "paralayang",
  pesertaContoh: "dimas",
  kartu: {
    label: "TANTANGAN WAHANA JATIM PARK 1",
    judul: "Kelompok Paralayang",
    baris: ["413", "poin tim", "17 wahana sah · rata-rata 338 dari 10 anggota", "Slotmu sekarang: Flying Tornado"],
    sisa: "Tutup 13.00",
    tombol: "Buka tantangan",
  },
};

export type TingkatWahana = "Ekstrem" | "Adrenalin" | "Seru" | "Santai";

// 78637 P02a blok Poin
export const WAHANA_TINGKAT: { tingkat: TingkatWahana; poin: number }[] = [
  { tingkat: "Ekstrem", poin: 300 },
  { tingkat: "Adrenalin", poin: 220 },
  { tingkat: "Seru", poin: 150 },
  { tingkat: "Santai", poin: 100 },
];

// 116488 P02b rincian aturan, 97177 Admin Daftar
export const WAHANA_ATURAN = {
  skorTim: "Skor tim = rata-rata poin semua anggota, ditambah bonus.",
  bonusKompak: 100,
  bonusKompakTeks: "Bonus kompak: semua anggota selesai minimal 2 wahana",
  bonusJelajah: 75,
  bonusJelajahTeks: "Bonus jelajah: tim menyentuh keempat tingkat",
  slotPerWahana: 3,
  slotSekaligus: 1,
  batasPegang: "45 menit",
  maksPerOrang: 3,
  kirimUlang: 5,
  tidakDihitung: "Foto di depan papan nama wahana tidak dihitung.",
  dihitung: "Sudah duduk di kursi wahana, pengaman terpasang, difoto teman dari luar pagar.",
  ditolak: "Berdiri di depan papan nama atau gerbang, atau membawa HP naik wahana.",
  jamBuka: "09.00 sampai 13.00",
  tinjauanSampai: "17.00",
} as const;

export type Wahana = {
  id: string;
  nama: string;
  tingkat: TingkatWahana;
  poin: number;
  deskripsi?: string;
  syaratNaik: string;
  status: "aktif" | "tutup";
  /** Wahana cadangan, dipakai bila wahana utama tutup. */
  cadangan?: boolean;
  /** Keterangan status di layar panitia. */
  keterangan?: string;
};

// 97177 Admin Daftar, 78904 A02 Status wahana dan slot, 78014 P04a, 78078 P04b, 78578 P04c
export const WAHANA_DAFTAR: Wahana[] = [
  { id: "gyroscope", nama: "Gyroscope", tingkat: "Ekstrem", poin: 300, syaratNaik: "Min 150 cm, maks 80 kg", status: "aktif" },
  { id: "flying-tornado", nama: "Flying Tornado", tingkat: "Ekstrem", poin: 300, deskripsi: "Ayunan dan putaran vertikal di ketinggian.", syaratNaik: "Belum ada", status: "aktif" },
  { id: "superman-coaster", nama: "Superman Coaster", tingkat: "Ekstrem", poin: 300, syaratNaik: "Belum ada", status: "aktif" },
  { id: "himalaya-coaster", nama: "Himalaya Coaster", tingkat: "Adrenalin", poin: 220, syaratNaik: "Belum ada", status: "aktif" },
  { id: "gold-mining-coaster", nama: "Gold Mining Coaster", tingkat: "Adrenalin", poin: 220, deskripsi: "Coaster bertema tambang emas.", syaratNaik: "Belum ada", status: "aktif" },
  { id: "enterprise-ride", nama: "Enterprise Ride", tingkat: "Adrenalin", poin: 220, syaratNaik: "Min 120 cm, maks 75 kg", status: "aktif" },
  { id: "sky-swinger", nama: "Sky Swinger", tingkat: "Seru", poin: 150, syaratNaik: "Belum ada", status: "aktif" },
  { id: "dragon-coaster", nama: "Dragon Coaster", tingkat: "Seru", poin: 150, syaratNaik: "Belum ada", status: "aktif" },
  { id: "froggy", nama: "Froggy", tingkat: "Seru", poin: 150, deskripsi: "Menara lompat naik turun yang ringan.", syaratNaik: "Belum ada", status: "aktif" },
  { id: "sky-ride", nama: "Sky Ride", tingkat: "Santai", poin: 100, syaratNaik: "Belum ada", status: "aktif" },
  { id: "science-center", nama: "Science Center", tingkat: "Santai", poin: 100, syaratNaik: "Belum ada", status: "tutup", keterangan: "Santai · 100 pt · perawatan sejak 09.40" },
  { id: "galeri-etnik", nama: "Galeri Etnik", tingkat: "Santai", poin: 100, syaratNaik: "Belum ada", status: "aktif" },
  { id: "rumah-adat-madura", nama: "Rumah Adat Madura", tingkat: "Santai", poin: 100, syaratNaik: "Belum ada", status: "aktif" },
  {
    id: "indonesia-heritage-museum", nama: "Indonesia Heritage Museum", tingkat: "Santai", poin: 100, syaratNaik: "Belum ada", status: "aktif",
    cadangan: true, keterangan: "Santai · 100 pt · pengganti Science Center",
  },
];

export type SlotWahana = {
  wahana: string;
  /** Anggota yang fotonya sah di wahana ini. */
  sah: string[];
  /** Anggota yang sedang memegang slot, belum ada foto sah. */
  memegang?: string;
  /** Petunjuk di kartu, persis seperti di desain. */
  petunjuk?: string;
};

/**
 * Slot Kelompok Paralayang pukul 10.45 di daftar wahana (P03, tanpa Science Center yang tutup).
 * Desain hanya menampilkan 15 chip sah; rani di Superman Coaster (tertutup chip "Kamu selesai") dan
 * sari di Rumah Adat Madura ditambahkan supaya cocok dengan hitungan per anggota (Rani 3, Sari 3) dan rata-rata 338.
 */
// 77747 P03 Daftar wahana dan skor tim
export const WAHANA_SLOT_PARALAYANG: SlotWahana[] = [
  { wahana: "gyroscope", sah: ["rani", "bima", "sari"] },
  { wahana: "flying-tornado", sah: [], memegang: "dimas", petunjuk: "Ketuk untuk foto bukti" },
  { wahana: "superman-coaster", sah: ["dimas", "rani"], petunjuk: "Kamu selesai" },
  { wahana: "himalaya-coaster", sah: ["bima", "nadia"] },
  { wahana: "gold-mining-coaster", sah: ["sari", "bagas"] },
  { wahana: "enterprise-ride", sah: [] },
  { wahana: "sky-swinger", sah: ["bima", "nanda"] },
  { wahana: "dragon-coaster", sah: ["nanda", "fajar"] },
  { wahana: "froggy", sah: [], memegang: "nadia", petunjuk: "Ketuk untuk fotokan teman" },
  { wahana: "sky-ride", sah: ["raka", "bagas"] },
  { wahana: "galeri-etnik", sah: ["rani"] },
  { wahana: "rumah-adat-madura", sah: ["sari"] },
  { wahana: "indonesia-heritage-museum", sah: [] },
];

// 77747 P03 chip anggota (urutan tampil) dan 116859 P03k
export const WAHANA_ANGGOTA_PARALAYANG: { idOrang: string; wahana: number }[] = [
  { idOrang: "rani", wahana: 3 },
  { idOrang: "bima", wahana: 3 },
  { idOrang: "dimas", wahana: 1 },
  { idOrang: "sari", wahana: 3 },
  { idOrang: "nanda", wahana: 2 },
  { idOrang: "raka", wahana: 1 },
  { idOrang: "nadia", wahana: 1 },
  { idOrang: "bagas", wahana: 2 },
  { idOrang: "fajar", wahana: 1 },
  { idOrang: "hendra", wahana: 0 },
];

// 77679 P01 Beranda, 77747 P03, 79106 Catatan peserta (3.380 dibagi 10 = 338, ditambah 75 = 413)
export const WAHANA_SKOR_PARALAYANG = {
  jam: "10.45",
  skorTim: 413,
  wahanaSah: 17,
  totalPoinAnggota: 3380,
  anggota: 10,
  rataRata: 338,
  bonusJelajah: 75,
  bonusJelajahTercapai: true,
  bonusKompakTercapai: false,
  bonusKompakTeks: "5 anggota lagi capai 2 wahana",
  belumDuaWahana: ["dimas", "raka", "nadia", "fajar", "hendra"],
  teksBeranda: "17 wahana sah · rata-rata 338 dari 10 anggota",
  slotmu: "Slotmu sekarang: Flying Tornado",
} as const;

// 78259 P07b Sah skor tim naik, 78014 P04a (keadaan sesudahnya)
export const WAHANA_SESUDAH_FLYING_TORNADO = {
  idOrang: "dimas",
  wahana: "flying-tornado",
  poin: 300,
  jam: "10.47",
  catatan: "Disetujui otomatis · 10.47",
  skorSebelum: 413,
  skorSesudah: 443,
  wahanaSah: 18,
  rataRata: 368,
  bonusKompakTeks: "4 anggota lagi capai 2 wahana",
  penjelasan: "Skor tim memakai rata-rata 10 anggota, jadi naiknya lebih kecil dari poin wahana.",
} as const;

// 78014 P04a, 78078 P04b, 78578 P04c, 78153 P07c, 78210 P07d, 117464 P07a: teks sheet dan hasil
export const WAHANA_TEKS_SHEET = {
  ambilSlot: { wahana: "gold-mining-coaster", sisaSlotTim: "Sisa slot timmu: 1 dari 3", kuotaPribadi: "Kuota pribadimu: 2 dari 3 wahana", tombol: "Ambil slot ini" },
  slotmu: {
    wahana: "flying-tornado",
    teks: "Buka kamera, lalu titip HP-mu ke teman sebelum naik. Ia memotretmu dari luar pagar.",
    tombol: "Buka kamera bukti",
    lepas: "Lepas slot",
  },
  fotokanTeman: {
    wahana: "froggy",
    sisaSlotTim: "Sisa slot timmu: 2 dari 3",
    kuotaPribadi: "Kuota pribadimu: 1 dari 3 wahana",
    peringatan: "Kamu masih memegang slot Flying Tornado. Kirim foto atau lepas dulu.",
    judul: "Fotokan teman",
    teks: "Pilih teman yang sudah duduk di wahana ini.",
    teman: "nadia",
    statusTeman: "Menunggu foto",
  },
  memeriksa: "Biasanya 3 sampai 8 detik. Slot tetap dipegang selama diperiksa.",
  ditolak: { alasan: "Foto diambil di depan papan nama wahana, belum terlihat duduk dengan pengaman.", kirimUlang: "Slot tetap dipegang. Kesempatan kirim ulang: 4 dari 5" },
  ditinjau: { jam: "10.47", teks: "Foto kurang jelas. Panitia akan memeriksanya. Lanjut saja ke wahana lain." },
  kamera: "Pemotret berdiri di luar pagar. Foto saat pemilik HP sudah duduk dengan pengaman.",
} as const;

export type AntreanWahana = { kelompok: IdKelompok; wahana: string; jam: string; ai: number; pemegang?: string };

// 78784 A01 Antrean tinjauan, 78904 A02 Status wahana dan slot
export const WAHANA_TINJAUAN_PANITIA = {
  menunggu: 4,
  lolosAi: 88,
  wahanaAktif: 13,
  antrean: [
    { kelompok: "paralayang", wahana: "froggy", jam: "10.52", ai: 71, pemegang: "nadia" },
    { kelompok: "tugu", wahana: "gold-mining-coaster", jam: "10.48", ai: 64 },
    { kelompok: "cangar", wahana: "sky-ride", jam: "10.50", ai: 58 },
    { kelompok: "coban-rondo", wahana: "galeri-etnik", jam: "10.55", ai: 60 },
  ] as AntreanWahana[],
  catatanAi: "Duduk di kursi dengan pengaman terpasang. Wajah agak jauh dari kamera.",
  alasanTolak: ["Hanya foto di papan nama", "Kursi tidak terlihat", "Bukan pemegang slot"],
  catatan: "Sesi tutup 13.00. Foto yang ragu diselesaikan paling lambat 17.00.",
  pengalihan: {
    judul: "Science Center dialihkan ke Indonesia Heritage Museum",
    teks: "Peserta tidak lagi melihat Science Center. 2 slot yang dipegang dilepas tanpa penalti: Tugu 1, Cangar 1.",
  },
} as const;

// 78637 P02a Pembuka, 77679 P01 Beranda tantangan berjalan, 79355 Rapor Kelompokku (desain tanpa layar belum dibuka dan selesai)
export const WAHANA_LAYAR: Record<KeadaanGame, LayarGame> = {
  "belum-dibuka": {
    chip: "TANTANGAN WAHANA · JATIM PARK 1", judul: "Naik wahana, kumpulkan poin tim",
    teks: "Hari 3, 09.00 sampai 13.00. Tiap orang maksimal 3 wahana berbeda.", tombol: "Pilih wahana", frame: 78637,
  },
  berlangsung: {
    chip: "Sedang berlangsung", judul: "Kelompok Paralayang", teks: "17 wahana sah · rata-rata 338 dari 10 anggota", tombol: "Buka tantangan", frame: 77679,
  },
  selesai: {
    chip: "Ke-1 dari 6", judul: "Wahana Jatim Park 1", teks: "Ke-1 dari 6 · 23 wahana sah", frame: 79355,
  },
};

// 79496 Klasemen lengkap: kolom Wahana
export const WAHANA_SKOR_KELOMPOK: SkorKelompok = {
  paralayang: 655,
  jodipan: 622,
  tugu: 653,
  kayutangan: 545,
  cangar: 522,
  "coban-rondo": 617,
};

// 79355 Rapor Kelompokku: Wahana ke-1 dari 6, 23 wahana sah (akhir sesi)
export const WAHANA_RAPOR_PARALAYANG = { wahanaSah: 23, peringkat: 1 } as const;
