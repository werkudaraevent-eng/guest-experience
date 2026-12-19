import { GTS_ATURAN_TINGKAT, GTS_SPOT_SESI_1, KARAOKE_JURI_BOD, KARAOKE_URUTAN, cariOrang, type IdKelompok } from "../../../data";

/*
 * Data dummy layar admin Kuis live (desain 34: 65660 sampai 67120), Guess the Spot dan Karaoke Battle (34b).
 * Teks dan angka persis desain. Yang tidak ada di desain ditandai di komentar.
 */

/* ---------------- Kuis live ---------------- */

export type Level = "Mudah" | "Sedang" | "Sulit" | "Sangat sulit";
export const LEVEL: Level[] = ["Mudah", "Sedang", "Sulit", "Sangat sulit"];
/** 66298: "Mudah 15 detik · Sedang 20 · Sulit 30 · Sangat sulit 40." */
export const DETIK_LEVEL: Record<Level, number> = { Mudah: 15, Sedang: 20, Sulit: 30, "Sangat sulit": 40 };
export const HURUF = ["A", "B", "C", "D"] as const;

export type Soal = { id: string; level: Level; teks: string; pilihan: [string, string, string, string]; benar: 0 | 1 | 2 | 3 };
export type Pengendali = { idOrang: string };
export type Permainan = { nomor: number; status: "lobi" | "selesai"; keterangan: string };
export type Kuis = { id: string; judul: string; soal: Soal[]; pengendali: Pengendali[]; permainan: Permainan[]; token: string | null };

const s = (n: number, level: Level, teks: string, pilihan: [string, string, string, string], benar: 0 | 1 | 2 | 3): Soal => ({ id: `s${n}`, level, teks, pilihan, benar });

// 65822 Detail soal: 18 soal, jawaban benar bertanda centang
export const SOAL_WAM_2026: Soal[] = [
  s(1, "Mudah", "Kota Batu berada di provinsi mana?", ["Jawa Barat", "Jawa Tengah", "Jawa Timur", "Bali"], 2),
  s(2, "Mudah", "Buah apa yang terkenal dari Kota Batu?", ["Apel", "Durian", "Salak", "Nanas"], 0),
  s(3, "Mudah", "WAM adalah singkatan dari Werkudara apa?", ["Annual Meeting", "Art Market", "Auto Mall", "Area Map"], 0),
  s(4, "Mudah", "Jatim Park ada di kota mana?", ["Malang", "Surabaya", "Batu", "Kediri"], 2),
  s(5, "Mudah", "Ibu kota Provinsi Jawa Timur adalah?", ["Surabaya", "Malang", "Kediri", "Madiun"], 0),
  s(6, "Sedang", "Tahun berapa Batu menjadi kota sendiri?", ["1999", "2001", "2005", "2010"], 1),
  s(7, "Sedang", "WAM 2026 berlangsung di kota mana?", ["Batu", "Malang", "Surabaya", "Yogyakarta"], 0),
  s(8, "Sedang", "Kampung warna-warni di Malang bernama?", ["Jodipan", "Dago", "Taman Sari", "Kemlagi"], 0),
  s(9, "Sedang", "Gunung yang tampak dari Kota Batu?", ["Merapi", "Arjuno", "Rinjani", "Kerinci"], 1),
  s(10, "Sedang", "Tugu di Alun-alun Kota Batu berbentuk buah apa?", ["Jeruk", "Apel", "Salak", "Mangga"], 1),
  s(11, "Sulit", "Sungai yang membelah Kota Malang?", ["Bengawan Solo", "Brantas", "Citarum", "Progo"], 1),
  s(12, "Sulit", "Candi Singosari peninggalan kerajaan?", ["Mataram", "Majapahit", "Singhasari", "Kediri"], 2),
  s(13, "Sulit", "Gunung tertinggi di Pulau Jawa?", ["Semeru", "Slamet", "Gede", "Raung"], 0),
  s(14, "Sulit", "Pusat Kerajaan Majapahit kini berada di?", ["Trowulan", "Singosari", "Kediri", "Blitar"], 0),
  s(15, "Sulit", "Pelabuhan utama di Surabaya bernama?", ["Tanjung Priok", "Tanjung Perak", "Benoa", "Merak"], 1),
  s(16, "Sangat sulit", "Siapa pendiri Kerajaan Singhasari?", ["Ken Arok", "Raden Wijaya", "Hayam Wuruk", "Airlangga"], 0),
  s(17, "Sangat sulit", "Sapta Prasetya Sukarno diucapkan di kota?", ["Blitar", "Batu", "Malang", "Kediri"], 0),
  s(18, "Sangat sulit", "Candi Jago di Malang berlatar agama?", ["Buddha", "Hindu", "Islam", "Kristen"], 0),
];

/** Kuis pemanasan: desain hanya menulis "6 soal · 1 pengendali · 0 permainan". Isi soal diambil dari soal desain di atas. */
const SOAL_PEMANASAN: Soal[] = [0, 1, 3, 5, 6, 8].map((i) => ({ ...SOAL_WAM_2026[i], id: `p${i + 1}` }));

// 65660 Daftar, 66851 Pengendali dan layar
export const KUIS_AWAL: Kuis[] = [
  {
    id: "kuis-wam-2026",
    judul: "Kuis WAM 2026",
    soal: SOAL_WAM_2026,
    pengendali: [{ idOrang: "dedi" }, { idOrang: "reza" }],
    permainan: [
      { nomor: 2, status: "lobi", keterangan: "8 dari 60 anggota sudah masuk" },
      { nomor: 1, status: "selesai", keterangan: "60 anggota · 18 soal" },
    ],
    token: "qz_8f3k2xv9",
  },
  {
    id: "kuis-pemanasan",
    judul: "Kuis pemanasan",
    soal: SOAL_PEMANASAN,
    pengendali: [{ idOrang: "dedi" }],
    permainan: [],
    token: null,
  },
];

export const URL_LAYAR = "https://contoh.id/wam2026/kuis/layar/";
/** Daftar 65660 menulis "Layar besar ••••k4Qz" dan Detail "Tautan aktif ••••k4Qz": empat karakter penanda tautan. */
export const PENANDA_TOKEN: Record<string, string> = { qz_8f3k2xv9: "k4Qz" };

export type BarisHasilKelompok = { peringkat: number; kelompok: string; anggota: string; skor: string };
export type BarisSumbangan = { no: number; anggota: string; benar: string; sumbangan: string };
export type BarisPerSoal = { soal: string; benar: number; salah: number; tidak: number };

// 66972 Hasil permainan 1
export const HASIL_PERMAINAN_1 = {
  judul: "Hasil permainan 1 · 6 kelompok, 60 anggota",
  kelompok: [
    { peringkat: 1, kelompok: "Jodipan", anggota: "10 anggota", skor: "57.420" },
    { peringkat: 2, kelompok: "Paralayang", anggota: "10 anggota", skor: "56.180" },
    { peringkat: 3, kelompok: "Tugu", anggota: "10 anggota", skor: "55.040" },
    { peringkat: 4, kelompok: "Kayutangan", anggota: "10 anggota", skor: "53.260" },
    { peringkat: 5, kelompok: "Coban Rondo", anggota: "10 anggota", skor: "52.870" },
    { peringkat: 6, kelompok: "Cangar", anggota: "10 anggota", skor: "47.910" },
  ] as BarisHasilKelompok[],
  labelSumbangan: "Sumbangan per anggota · Jodipan, juara 1 · total 57.420",
  // Angka dari desain 66972. Nama di desain berasal dari kelompok lain; di sini dipakai 10 anggota Jodipan dari orang.ts.
  sumbangan: [
    ["ayu", "17 dari 18", "6.420"], ["citra", "16 dari 18", "6.210"], ["eko", "15 dari 18", "5.940"], ["gilang", "15 dari 18", "5.870"],
    ["wulan", "16 dari 18", "5.790"], ["indra", "15 dari 18", "5.680"], ["maya", "15 dari 18", "5.560"], ["arga", "14 dari 18", "5.500"],
    ["sinta", "14 dari 18", "5.300"], ["teddy", "13 dari 18", "5.150"],
  ].map(([id, benar, sumbangan], i) => ({ no: i + 1, anggota: cariOrang(id).panggilan, benar, sumbangan })) as BarisSumbangan[],
  perSoal: [
    { soal: "1. Kota Batu berada di provinsi mana?", benar: 58, salah: 1, tidak: 1 },
    { soal: "7. WAM 2026 berlangsung di kota mana?", benar: 43, salah: 15, tidak: 2 },
    { soal: "16. Siapa pendiri Kerajaan Singhasari?", benar: 31, salah: 24, tidak: 5 },
  ] as BarisPerSoal[],
};

/* ---------------- Guess the Spot ---------------- */

export type IdSesiGts = 1 | 2;
export type TingkatSlot = 0 | 1 | 2 | 3 | 4; // indeks: tingkat 1 sampai 4, lalu bonus
export const LABEL_TINGKAT = ["Tingkat 1", "Tingkat 2", "Tingkat 3", "Tingkat 4", "Bonus"] as const;
export const KEPING = [16, 25, 36, 49, 64] as const;
export const labelSlotPanjang = (t: number) => (t === 4 ? "Tingkat bonus" : `Tingkat ${t + 1}`);

export type SpotBank = { id: string; nama: string; kota: string; sesi: IdSesiGts; pilihan: [string, string, string, string]; benar: 0 | 1 | 2 | 3; foto?: string };
export type SlotGts = { nama: string; pengecoh: [string, string, string]; jenis: string; lokasi: string; tahukah: string; foto?: string };
export type AturanPoin = { target: string; susunCepat: string; susunLewat: string; tebakBenar: string };

// 92459 Slot sesi 1 (dari data/game-gts) dan 101884 Ubah slot tingkat 3 (jenis, lokasi, Tahukah kamu)
const SLOT_SESI_1: SlotGts[] = GTS_SPOT_SESI_1.map((sp, i) => {
  const pengecoh = sp.pilihan.filter((p) => p !== sp.jawaban) as [string, string, string];
  const [jenis, lokasi] = sp.tahukah ? sp.tahukah.jenis.split(" · ") : ["", ""];
  const tingkat3 = i === 2;
  return {
    nama: sp.jawaban,
    pengecoh,
    jenis: tingkat3 ? "Museum transportasi" : jenis,
    lokasi: tingkat3 ? "Kota Batu" : lokasi,
    tahukah: tingkat3 ? "Koleksi kendaraan dari berbagai zaman dan negara, ditata dalam zona bertema kota dunia." : sp.tahukah?.teks ?? "",
    foto: sp.foto,
  };
});

/**
 * Sesi 2: desain hanya menulis "5 dari 5 slot" tanpa isi slot. Isi dummy disusun dari nama spot Kota Batu yang
 * sudah muncul di desain (pengecoh Sesi 1), tanpa nama baru.
 */
const SLOT_SESI_2: SlotGts[] = [
  { nama: "Predator Fun Park", pengecoh: ["Eco Green Park", "Jatim Park 1", "Coban Talun"], jenis: "", lokasi: "", tahukah: "" },
  { nama: "Eco Green Park", pengecoh: ["Batu Secret Zoo", "Predator Fun Park", "Museum Angkut"], jenis: "", lokasi: "", tahukah: "" },
  { nama: "Batu Secret Zoo", pengecoh: ["Museum Satwa (Jatim Park 2)", "Eco Green Park", "Jatim Park 1"], jenis: "", lokasi: "", tahukah: "" },
  { nama: "Coban Talun", pengecoh: ["Coban Rondo", "Coban Rais", "Coban Putri"], jenis: "", lokasi: "", tahukah: "" },
  { nama: "Pemandian Air Panas Cangar", pengecoh: ["Coban Talun", "Taman Langit Gunung Banyak", "Paralayang Gunung Banyak"], jenis: "", lokasi: "", tahukah: "" },
];

export const SLOT_AWAL: Record<IdSesiGts, SlotGts[]> = { 1: SLOT_SESI_1, 2: SLOT_SESI_2 };

const bank = (id: string, nama: string, sesi: IdSesiGts, pilihan: [string, string, string, string], benar: 0 | 1 | 2 | 3 = 0, foto?: string): SpotBank => ({ id, nama, kota: "Batu", sesi, pilihan, benar, foto });

/**
 * Bank foto (91827): desain menulis 30 spot dan menampilkan 6 baris. Baris yang tidak tampil di desain tidak diisi nama
 * karangan; bank dummy hanya memuat spot yang namanya ada di desain. Jumlah total tetap 30 seperti desain.
 */
export const BANK_AWAL: SpotBank[] = [
  bank("alun-alun", "Alun-Alun Kota Batu", 1, ["Alun-Alun Kota Batu", "Museum Angkut", "Coban Rondo", "Taman Rekreasi Selecta"], 0, "/dev/wam2026-ui/gts-alun-alun.jpg"),
  bank("jatim-park-1", "Jatim Park 1", 1, ["Jatim Park 1", "Museum Angkut", "Eco Green Park", "Batu Secret Zoo"]),
  bank("museum-angkut", "Museum Angkut", 1, ["Museum Angkut", "Jatim Park 1", "Predator Fun Park", "Eco Green Park"]),
  bank("bns", "Batu Night Spectacular", 1, ["Batu Night Spectacular", "Jatim Park 1", "Paralayang Gunung Banyak", "Pemandian Air Panas Cangar"]),
  // 92068 Ubah spot: pilihan jawaban Coban Rondo
  bank("coban-rondo", "Coban Rondo", 1, ["Coban Rondo", "Coban Rais", "Coban Talun", "Coban Putri"]),
  bank("selecta", "Taman Rekreasi Selecta", 1, ["Taman Rekreasi Selecta", "Eco Green Park", "Coban Rondo", "Museum Satwa (Jatim Park 2)"]),
  bank("paralayang", "Paralayang Gunung Banyak", 1, ["Paralayang Gunung Banyak", "Taman Langit Gunung Banyak", "Coban Talun", "Batu Secret Zoo"]),
  ...SLOT_SESI_2.map((sl, i) => bank(`s2-${i}`, sl.nama, 2, [sl.nama, ...sl.pengecoh])),
];
/** 91827: "Bank foto · 30 spot". */
export const JUMLAH_BANK_DESAIN = 30;

// 91827 Daftar sesi
export const SESI_GTS: { nomor: IdSesiGts; judul: string; jendela: string }[] = [
  { nomor: 1, judul: "Sesi 1 · Spot Batu", jendela: "Dibuka panitia, contoh 10.30 sampai 11.30" },
  { nomor: 2, judul: "Sesi 2 · Spot Batu", jendela: "Sekitar 1,5 jam sebelum tiba, contoh 15.30 sampai 16.30" },
];


// 92676 Poin dan target (DRAF)
export const POIN_AWAL: AturanPoin[] = GTS_ATURAN_TINGKAT.map((a) => ({
  target: a.target, susunCepat: String(a.susunCepat), susunLewat: String(a.susunLewat), tebakBenar: String(a.tebakBenar),
}));

// 102792, 103044: nama berkas unggahan contoh
export const BERKAS_CONTOH = ["alun-alun-kota-batu.jpg", "batu-night-spectacular.jpg", "museum-angkut.jpg", "paralayang-gunung-banyak.jpg", "taman-rekreasi-selecta.jpg"];

/* ---------------- Karaoke Battle ---------------- */

export type Penampilan = { id: string; kelompok: IdKelompok; lagu: string; jendela: string };

// 94140 Urutan tampil
export const PENAMPILAN_AWAL: Penampilan[] = KARAOKE_URUTAN.map((p) => ({ id: `pn-${p.kelompok}`, kelompok: p.kelompok, lagu: "", jendela: "90 detik" }));
// 94140 Juri BOD (Bima, Sari), 94718 daftar BOD: Bima, Sari, Nanda, Raka
export const JURI_AWAL: string[] = KARAOKE_JURI_BOD.map((j) => j.idOrang);
export const CALON_JURI: string[] = ["bima", "sari", "nanda", "raka"];
export const BOBOT_BOD_AWAL = 60;
