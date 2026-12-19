import type { InfoGame, KeadaanGame, LayarGame, SkorKelompok } from "./game-tipe";

/*
 * Game 1 Guess the Spot: di kereta Hari 1, 2 sesi, tiap sesi 4 tingkat dan 1 bonus.
 * Sumber: desain 20 Guess the Spot, 09 Detail sesi, 34b Admin game, 24 Klasemen. Angka poin dan target masih DRAF.
 */

// 123089 Detail sesi game, 73903 P03 Pembuka sesi, 74421 P03b rincian poin
export const GTS_INFO: InfoGame = {
  id: "guess-the-spot",
  nama: "Guess the Spot",
  nomor: 1,
  sesi: ["h1-gts-1", "h1-gts-2"],
  waktu: "Sel, 5 Jan · Sesi 1 10.30, Sesi 2 15.30",
  tempat: "Kereta ke Malang",
  judul: "Susun foto, tebak tempatnya",
  ringkas: "4 tingkat, makin sulit, plus 1 tingkat bonus. Sekitar 20 menit.",
  aturan: [
    "Ketuk dua keping untuk menukar posisi sampai fotonya utuh.",
    "Tebak nama tempatnya dari 4 pilihan. Hanya satu kali jawab.",
    "Lanjut ke tingkat berikutnya dengan keping lebih banyak.",
  ],
  draf: ["Angka poin dan target masih draf."],
  kelompokContoh: "paralayang",
  pesertaContoh: "rani",
  kartu: {
    label: "GUESS THE SPOT",
    judul: "Susun foto, tebak tempatnya",
    baris: ["Spot Batu · 4 tingkat dan bonus · sekitar 20 menit", "Kelompok Paralayang", "Dibuka panitia setelah kereta berangkat"],
    tombol: "Buka game",
  },
};

// 73903 P03 Pembuka sesi, blok POIN
export const GTS_TEKS_POIN = {
  ringkas: "Tebakan benar +50 di tiap tingkat. Susun foto juga dapat poin, lebih besar bila selesai sebelum target waktu.",
  catatan: "Tebakan benar selalu lebih berharga daripada menyusun cepat. Tingkat bonus tidak wajib, tambah sampai +50.",
  rincian: "Susun: angka besar bila selesai sebelum target, angka kecil bila lewat. Tebakan salah tidak mengurangi poin. Poin timmu: rata-rata anggota yang ikut main.",
} as const;

export type TingkatGts = 1 | 2 | 3 | 4 | "bonus";

export type AturanTingkatGts = {
  tingkat: TingkatGts;
  keping: 16 | 25 | 36 | 49 | 64;
  /** Target waktu "MM:SS". */
  target: string;
  /** Poin susun bila selesai sebelum target. */
  susunCepat: number;
  /** Poin susun bila lewat target. */
  susunLewat: number;
  tebakBenar: number;
};

// 74421 P03b rincian poin dan 92676 Admin Poin dan target (DRAF)
export const GTS_ATURAN_TINGKAT: AturanTingkatGts[] = [
  { tingkat: 1, keping: 16, target: "01:00", susunCepat: 45, susunLewat: 27, tebakBenar: 50 },
  { tingkat: 2, keping: 25, target: "02:00", susunCepat: 60, susunLewat: 36, tebakBenar: 50 },
  { tingkat: 3, keping: 36, target: "03:00", susunCepat: 85, susunLewat: 51, tebakBenar: 50 },
  { tingkat: 4, keping: 49, target: "05:00", susunCepat: 110, susunLewat: 66, tebakBenar: 50 },
  { tingkat: "bonus", keping: 64, target: "08:00", susunCepat: 30, susunLewat: 18, tebakBenar: 20 },
];

export type SesiGts = {
  nomor: 1 | 2;
  idSesi: string;
  label: string;
  spot: string;
  kapan: string;
  ringkas: string;
  /** Jendela di layar panitia. */
  jendelaPanitia: string;
  slotSiap: string;
};

// 73732 P02 Hub 2 sesi, 74779 A01 Kendali 2 sesi, 91827 Admin Daftar
export const GTS_SESI: SesiGts[] = [
  {
    nomor: 1, idSesi: "h1-gts-1", label: "SESI 1 · BERANGKAT", spot: "Spot Batu", kapan: "Setelah kereta berangkat",
    ringkas: "4 tingkat dan 1 bonus · sekitar 20 menit", jendelaPanitia: "Dibuka panitia, contoh 10.30 sampai 11.30", slotSiap: "5 dari 5 slot",
  },
  {
    nomor: 2, idSesi: "h1-gts-2", label: "SESI 2 · MENJELANG TIBA", spot: "Spot Batu", kapan: "Sekitar 1 jam sebelum tiba",
    ringkas: "4 tingkat dan 1 bonus · sekitar 20 menit", jendelaPanitia: "Sekitar 1 jam sebelum tiba, contoh 15.30 sampai 16.30", slotSiap: "5 dari 5 slot",
  },
];

export type SpotGts = {
  tingkat: TingkatGts;
  keping: number;
  /** Nama spot, sekaligus jawaban benar. */
  jawaban: string;
  /** Empat pilihan dalam urutan tampil. Untuk tingkat tanpa layar tebak, urutan dari tabel admin (jawaban dulu). */
  pilihan: [string, string, string, string];
  /** Teks Tahukah kamu, tampil sesudah menjawab. Tidak ada di desain untuk sebagian tingkat. */
  tahukah?: { jenis: string; teks: string };
  foto?: string;
};

// 92459 Admin Slot sesi, 90754 P06a Tebak, 90799 P06c, 74038 P07a, 74075 P07b, 74107 P07c, 74890 A02 Foto sesi
export const GTS_SPOT_SESI_1: SpotGts[] = [
  {
    tingkat: 1, keping: 16, jawaban: "Alun-Alun Kota Batu",
    pilihan: ["Alun-Alun Kota Batu", "Museum Angkut", "Coban Rondo", "Taman Rekreasi Selecta"],
    tahukah: { jenis: "Taman kota · Pusat Kota Batu", teks: "Bianglala dan patung apel jadi ikon alun-alun ini. Paling ramai sore sampai malam." },
    foto: "/dev/wam2026-ui/gts-alun-alun.jpg",
  },
  {
    tingkat: 2, keping: 25, jawaban: "Batu Night Spectacular",
    pilihan: ["Jatim Park 1", "Batu Night Spectacular", "Paralayang Gunung Banyak", "Pemandian Air Panas Cangar"],
    tahukah: { jenis: "Taman hiburan malam · Oro-Oro Ombo, Batu", teks: "Buka sore sampai malam, dengan wahana, pasar malam, dan taman lampion." },
  },
  {
    tingkat: 3, keping: 36, jawaban: "Museum Angkut",
    pilihan: ["Museum Angkut", "Jatim Park 1", "Predator Fun Park", "Eco Green Park"],
  },
  {
    tingkat: 4, keping: 49, jawaban: "Paralayang Gunung Banyak",
    pilihan: ["Paralayang Gunung Banyak", "Taman Langit Gunung Banyak", "Coban Talun", "Batu Secret Zoo"],
    tahukah: { jenis: "Bukit wisata · Songgokerto, Batu", teks: "Titik lepas landas paralayang. Dari sini Kota Batu terlihat dari ketinggian." },
  },
  {
    tingkat: "bonus", keping: 64, jawaban: "Taman Rekreasi Selecta",
    pilihan: ["Taman Rekreasi Selecta", "Eco Green Park", "Coban Rondo", "Museum Satwa (Jatim Park 2)"],
  },
];

// 91827 Admin Daftar: bank foto 30 spot, 6 baris tampil
export const GTS_BANK_FOTO = {
  jumlah: 30,
  keterangan: "30 spot Kota Batu. Tiap sesi memakai 5 spot. Tiap foto punya 4 pilihan jawaban, 1 benar.",
  contoh: [
    { nama: "Alun-Alun Kota Batu", kota: "Batu", sesi: "Sesi 1", slot: "Tingkat 1" },
    { nama: "Jatim Park 1", kota: "Batu", sesi: "Sesi 1", slot: "Cadangan" },
    { nama: "Museum Angkut", kota: "Batu", sesi: "Sesi 1", slot: "Tingkat 3" },
    { nama: "Batu Night Spectacular", kota: "Batu", sesi: "Sesi 1", slot: "Tingkat 2" },
    { nama: "Coban Rondo", kota: "Batu", sesi: "Sesi 1", slot: "Cadangan" },
    { nama: "Taman Rekreasi Selecta", kota: "Batu", sesi: "Sesi 1", slot: "Bonus" },
  ],
} as const;

export type HasilTingkatGts = {
  tingkat: TingkatGts;
  keping: number;
  /** Waktu susun "MM:SS". */
  waktu: string;
  susun: number;
  tebak: number;
  /** Jawaban yang dipilih Rani. */
  jawabanDipilih: string;
  benar: boolean;
};

// 74141 P08a Rangkuman dengan bonus, 74354 P08b tanpa bonus, 74038 P07a, 74075 P07b, 74107 P07c
export const GTS_HASIL_RANI_SESI_1: HasilTingkatGts[] = [
  { tingkat: 1, keping: 16, waktu: "00:52", susun: 45, tebak: 50, jawabanDipilih: "Alun-Alun Kota Batu", benar: true },
  { tingkat: 2, keping: 25, waktu: "01:35", susun: 60, tebak: 0, jawabanDipilih: "Jatim Park 1", benar: false },
  { tingkat: 3, keping: 36, waktu: "02:40", susun: 85, tebak: 50, jawabanDipilih: "Museum Angkut", benar: true },
  { tingkat: 4, keping: 49, waktu: "05:48", susun: 66, tebak: 50, jawabanDipilih: "Paralayang Gunung Banyak", benar: true },
  { tingkat: "bonus", keping: 64, waktu: "07:30", susun: 30, tebak: 20, jawabanDipilih: "Taman Rekreasi Selecta", benar: true },
];

// 74141 P08a (456, termasuk bonus +50), 74354 P08b (406), 74038/74075/74107 total sesi berjalan
export const GTS_SKOR_RANI_SESI_1 = {
  denganBonus: 456,
  tanpaBonus: 406,
  bonus: 50,
  /** Total sesi sesudah tingkat 1, 2, 3, 4. */
  totalBerjalan: [95, 155, 290, 406],
} as const;

export type ContohMenyusunGts = {
  tingkat: TingkatGts;
  waktu: string;
  kepingPas: string;
  poin: number;
  targetLabel: string;
  susunLabel: string;
  sisaIntip: 0 | 1;
  frame: number;
};

// 103498 P04, 73975 P04b, 104781 P04d, 103843 P04e, 103964 P04f, 104149 P04g
export const GTS_CONTOH_MENYUSUN: ContohMenyusunGts[] = [
  { tingkat: 1, waktu: "00:21", kepingPas: "9/16", poin: 0, targetLabel: "Selesai sebelum 01:00", susunLabel: "Susun +45", sisaIntip: 1, frame: 103498 },
  { tingkat: 2, waktu: "00:48", kepingPas: "14/25", poin: 95, targetLabel: "Selesai sebelum 02:00", susunLabel: "Susun +60", sisaIntip: 1, frame: 73975 },
  { tingkat: 2, waktu: "02:14", kepingPas: "21/25", poin: 95, targetLabel: "Lewat target 02:00", susunLabel: "Susun +36", sisaIntip: 0, frame: 104781 },
  { tingkat: 3, waktu: "01:12", kepingPas: "20/36", poin: 155, targetLabel: "Selesai sebelum 03:00", susunLabel: "Susun +85", sisaIntip: 1, frame: 103843 },
  { tingkat: 4, waktu: "03:40", kepingPas: "31/49", poin: 290, targetLabel: "Selesai sebelum 05:00", susunLabel: "Susun +110", sisaIntip: 1, frame: 103964 },
  { tingkat: "bonus", waktu: "04:05", kepingPas: "40/64", poin: 406, targetLabel: "Selesai sebelum 08:00", susunLabel: "Susun +30", sisaIntip: 1, frame: 104149 },
];

export type StatusMainGts = "selesai" | "menunggu-sinkron" | "belum-main" | "tidak-ikut";

// 73732 P02 Hub 2 sesi (urutan dan ikon status per anggota dari PNG)
export const GTS_STATUS_PARALAYANG_SESI_1: { idOrang: string; status: StatusMainGts }[] = [
  { idOrang: "rani", status: "belum-main" },
  { idOrang: "bima", status: "selesai" },
  { idOrang: "dimas", status: "selesai" },
  { idOrang: "sari", status: "selesai" },
  { idOrang: "nanda", status: "selesai" },
  { idOrang: "raka", status: "selesai" },
  { idOrang: "hendra", status: "selesai" },
  { idOrang: "nadia", status: "tidak-ikut" },
  { idOrang: "bagas", status: "menunggu-sinkron" },
  { idOrang: "fajar", status: "selesai" },
];

// 73732 P02 Hub, 73672 P01 Beranda
export const GTS_RINGKAS_PARALAYANG_SESI_1 = {
  selesai: 7,
  menungguSinkron: 1,
  belumMain: 1,
  tidakIkut: 1,
  /** Kartu Beranda: "7 dari 9 yang ikut sudah main". */
  yangIkut: 9,
  teksBeranda: "7 dari 9 yang ikut sudah main",
  teksHub: "Tinggal kamu. Poin kelompok dihitung dari rata-rata anggota yang ikut main.",
} as const;

// 74779 Panitia A01 Kendali 2 sesi, 104988 A01b Konfirmasi tutup dan simpan
export const GTS_PANTAUAN_PANITIA = {
  sesi: 1,
  tersinkron: 52,
  peserta: 60,
  menungguSinkron: 3,
  belumMain: 2,
  tidakIkut: 3,
  chip: "Dibuka, sisa 18 menit",
  tambahWaktu: "+15 menit",
  timBelumLengkap: [
    { kelompok: "jodipan", keterangan: "1 belum main · 1 menunggu sinkron" },
    { kelompok: "cangar", keterangan: "1 belum main" },
    { kelompok: "coban-rondo", keterangan: "2 menunggu sinkron" },
  ],
  konfirmasiTutup: {
    judul: "Tutup Sesi 1 dan simpan poin?",
    teks: "Peserta yang sedang main tidak bisa lanjut. Poin yang masih di HP tetap masuk bila jam selesainya di dalam jendela sesi.",
  },
} as const;

// 74537 P02b Belum dibuka, 73732 P02 Hub, 74141 P08a Rangkuman sesi
export const GTS_LAYAR: Record<KeadaanGame, LayarGame> = {
  "belum-dibuka": {
    chip: "Belum dibuka", judul: "Sesi 1", teks: "Dibuka panitia setelah kereta berangkat",
    catatan: "Tombol mulai muncul saat panitia membuka sesi. Jamnya mengikuti perjalanan kereta.", frame: 74537,
  },
  berlangsung: {
    chip: "Dibuka, sisa 42 menit", judul: "Sesi 1", teks: "7 dari 9 yang ikut sudah main", tombol: "Mulai sesi 1", frame: 73732,
  },
  selesai: {
    chip: "SESI 1 SELESAI", judul: "Poinmu sesi ini", teks: "Poin masuk ke kelompokmu", tombol: "Kembali ke Guess the Spot", frame: 74141,
  },
};

// 79496 Klasemen lengkap dan 79596 BOD Klasemen: kolom Spot
export const GTS_SKOR_KELOMPOK: SkorKelompok = {
  paralayang: 836,
  jodipan: 830,
  tugu: 895,
  kayutangan: 758,
  cangar: 870,
  "coban-rondo": 796,
};

// 79355 Rapor Kelompokku: Guess the Spot ke-3 dari 6
export const GTS_RAPOR_PARALAYANG = { sesi1: 410, sesi2: 426, peringkat: 3 } as const;
