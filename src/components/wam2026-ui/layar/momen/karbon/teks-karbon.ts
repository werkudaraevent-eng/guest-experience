import type { IconName } from "../../../ui";

/*
 * Teks lokal Jejak karbon peserta yang belum ada di data/karbon.ts. Semua persis dari desain halaman 14
 * (frame disebut per blok). Angka contoh di Panduan memang berbeda dari angka Rani (desain menulis "hanya gambaran").
 */

export const JUDUL_HALAMAN = "Jejak karbon";
export const JUDUL_PANDUAN = "Panduan";

// [81741] dan [45535]
export const TEKS_HALAMAN = {
  tautanPanduan: "Panduan Jejak karbon",
  asalJudul: "Asal angkamu",
  rincianJudul: "Dari mana asalnya",
  langkahJudul: "Langkah kecil",
  detailJudul: "Detail keseluruhan",
  detailSub: "Seluruh acara WAM 2026",
  katalogJudul: "Katalog emisi",
  katalogSub: "Cara kami menghitung jejak karbon WAM",
  totalAcara: "Total seluruh acara",
  jumlahPeserta: "Jumlah peserta",
  rataRata: "Rata-rata per peserta",
  jejakmu: "Jejakmu",
  perSumber: "PER SUMBER, SELURUH ACARA",
  faktorCaption: "FAKTOR EMISI (KG CO₂E)",
  sumberCaption: "SUMBER",
  perluDicek: "Perlu dicek",
  /* Versi sederhana 19 Des: satu angka, empat baris, isian peserta. */
  rataRata130: "Rata-rata peserta 130 kg.",
  dariIsianmu: "Perkiraan dari isianmu.",
  dariPanitia: "Perkiraan dari data panitia. Isi sendiri supaya lebih tepat.",
  isiTombol: "Isi perjalananmu",
  ubahTombol: "Ubah isianmu",
  perangkatCatatan: "Botol, laptop, isi daya HP. Dicatat panitia",
};

/** Pembanding sederhana terhadap rata-rata peserta (130 kg); selisih 5 kg dianggap sekitar rata-rata. */
export function pembanding(totalKg: number, rataRataKg: number): string {
  if (totalKg < rataRataKg - 5) return "Di bawah rata-rata peserta";
  if (totalKg > rataRataKg + 5) return "Di atas rata-rata peserta";
  return "Sekitar rata-rata peserta";
}

// Isi jejak karbon oleh peserta (tanpa frame desain; permintaan pemilik 19 Des)
export const TEKS_ISI = {
  judul: "Isi jejak karbon",
  pengantar: "Pilih yang sesuai denganmu. Angkanya langsung dihitung ulang.",
  perkiraan: "PERKIRAANMU",
  berangkat: "Berangkat",
  berangkatSub: "Dari rumah ke hotel di Batu",
  pulang: "Pulang",
  pulangSama: "Pulang dengan cara yang sama",
  km: "Jarak sekali jalan (km)",
  kmBantuan: "Perkiraan saja, misalnya dari peta.",
  rombonganBantuan: "Stasiun Tugu Yogyakarta ke Malang, tiket dari panitia.",
  kamar: "Kamar",
  kamarSub: "3 malam di hotel, dibagi rata dengan teman sekamar",
  makan: "Makan",
  porsi: "Porsi makan selama acara",
  porsiBantuan: "Di rundown ada 12 porsi.",
  perangkat: "Botol plastik, laptop, dan isi daya HP dicatat panitia. Kamu tidak perlu mengisinya.",
  simpan: "Simpan",
  pakaiDataPanitia: "Pakai data panitia lagi",
  galat: "Isian belum tersimpan. Periksa kolom merah, lalu simpan lagi.",
  tersimpan: (kg: string) => `Jejak karbon tersimpan · ${kg}`,
  dikembalikan: "Angkamu kembali memakai data panitia",
};

// [46698] [46795] [46892] [46979] Tur Jejak karbon
export type SorotTur = "angka" | "isi" | "rincian" | "panduan";
export const TUR: { judul: string; isi: string; sorot: SorotTur }[] = [
  { judul: "Ini angka kamu", isi: "Perkiraan jejak karbonmu selama WAM, dalam kg CO₂e.", sorot: "angka" },
  { judul: "Isi sendiri", isi: "Pilih cara berangkat dan pulang, teman sekamar, dan porsi makan. Perangkat dicatat panitia.", sorot: "isi" },
  { judul: "Dari mana angkanya", isi: "Empat bagian, masing-masing dengan kg dan catatan singkat. Detail keseluruhan di bawahnya menunjukkan seluruh acara.", sorot: "rincian" },
  { judul: "Panduan lengkap di sini", isi: "Langkah demi langkah, contoh hitungan, dan tanya jawab. Tur ini bisa diulang dari panduan.", sorot: "panduan" },
];
export const TEKS_TUR = { label: "TUR JEJAK KARBON", lewati: "Lewati tur", berikutnya: "Berikutnya", selesai: "Selesai" };

// [46614] Semua bagian
export const BAGIAN_PANDUAN = [
  "Apa itu jejak karbon",
  "Cara membaca kartumu",
  "Perjalanan, kamar, dan makan",
  "Perangkat",
  "Berangkat sendiri",
  "Detail keseluruhan dan Katalog",
  "Langkah kecil",
  "Pertanyaan umum",
  "Cek pemahaman",
] as const;

export const TEKS_PANDUAN = {
  pelatihan: "Pelatihan",
  semuaBagian: "Semua bagian",
  ketukPindah: "Ketuk untuk pindah",
  sebelumnya: "Sebelumnya",
  berikutnya: "Berikutnya",
};

// [46073] Bagian 1
export const BAGIAN_1 = {
  p1: "Setiap kegiatan meninggalkan jejak: perjalanan ke lokasi acara, kamar yang kita tempati, makanan yang kita santap. Jejak karbon adalah ukurannya, dalam kilogram CO₂e.",
  p2: "Di WAM kita menghitungnya bersama supaya tahu bagian mana yang paling besar dan apa yang bisa lebih ringan lain kali. Ini angka untuk berkaca, bukan nilai. Tidak ada yang dibayar dan tidak ada yang disalahkan.",
  info: "CO₂e adalah ukuran gabungan gas rumah kaca, disetarakan dengan karbon dioksida. Cukup ingat: makin kecil angkanya, makin ringan jejaknya.",
};

// [46109] Bagian 2: kartu contoh (persen bilah 250/32/39/3 dari 324 px)
export const BAGIAN_2 = {
  pengantar: "Kartu di atas halaman Jejak karbon memuat angkamu. Yang di bawah ini hanya gambaran.",
  contohLabel: "Contoh",
  contohTotal: "122",
  contohBilah: [
    { warna: "kamar", persen: 77.2 },
    { warna: "perjalanan", persen: 9.9 },
    { warna: "makan", persen: 12 },
    { warna: "perangkat", persen: 0.9 },
  ] as const,
  contohBaris: ["Kamar · 94 kg · 77%", "Perjalanan · 12 kg · 10%", "Makan & minum · 15 kg · 12%", "Perangkat · 1,2 kg · 1%"],
  poin: [
    { ikon: "leaf", teks: "Angka besar: perkiraan jejakmu selama WAM, dalam kg CO₂e. Angkanya berubah saat panitia memperbarui data." },
    { ikon: "sliders-horizontal", teks: "Bilah warna: tiap warna satu bagian (Perjalanan, Kamar, Makan & minum, Perangkat). Di bawah kartu, tiap bagian juga ditulis dengan nama dan persennya, jadi tidak bergantung pada warna." },
    { ikon: "arrows-left-right", teks: "Pembanding: kartu menyebut kamu di bawah, sekitar, atau di atas rata-rata peserta." },
    { ikon: "info", teks: "Kata perkiraan dan tanda ≈ berarti bagian itu masih memakai perkiraan, misalnya tiket atau kamarmu belum terdata." },
  ] as { ikon: IconName; teks: string }[],
};

export type BarisHitung = { ikon: IconName; hitungan: string; sub: string; kg: string };

// [46175] Bagian 3
export const BAGIAN_3 = {
  pengantar: "Awalnya diisi panitia dari data acara. Kamu bisa mengubahnya sendiri lewat Isi perjalananmu.",
  baris: [
    { ikon: "train", hitungan: "Kereta 720 km × 0,0164 kg per penumpang-km", sub: "Dari tiket kereta atau shuttle rombongan", kg: "12 kg" },
    { ikon: "buildings", hitungan: "3 malam × 62,7 kg, dibagi 2 penghuni", sub: "Dari pembagian kamar, dibagi rata penghuninya", kg: "94 kg" },
    { ikon: "calendar-blank", hitungan: "8 porsi × 1,9 kg", sub: "Dari sesi makan di rundown", kg: "15 kg" },
  ] as BarisHitung[],
  keliruJudul: "Kalau ada yang keliru",
  keliruTeks: "Semua peserta dihitung dengan data yang sama. Kalau ada yang keliru, misalnya tiketmu belum terdata, kabari panitia lewat Bantuan.",
  bukaBantuan: "Buka Bantuan",
};

// [46237] Bagian 4
export const BAGIAN_4 = {
  pengantar: "Botol plastik, laptop, dan isi daya HP dicatat panitia dan intern selama acara. Kamu tidak perlu mengisinya.",
  baris: [
    { ikon: "leaf", hitungan: "5 botol × 0,1 kg", sub: "Botol plastik", kg: "0,5 kg" },
    { ikon: "device-mobile", hitungan: "20 jam × 0,032 kWh × 0,87 kg per kWh", sub: "Laptop", kg: "0,6 kg" },
    { ikon: "device-mobile", hitungan: "6 kali isi × 0,019 kWh × 0,87 kg per kWh", sub: "Isi daya HP", kg: "0,1 kg" },
  ] as BarisHitung[],
  total: "Contoh di atas bersama-sama menambah 1,2 kg ke angkamu.",
  listrik: "Listrik dihitung dengan faktor 0,87 kg per kWh (jaringan PLN Jawa-Bali). Sumbernya ada di Katalog emisi.",
};

// [46310] Bagian 5
export const BAGIAN_5 = {
  pengantar: "Untuk peserta yang tidak naik kereta atau shuttle rombongan, misalnya menyetir sendiri atau naik motor.",
  caranyaJudul: "Caranya",
  caranya: [
    "Buka Jejak karbon, lalu ketuk Isi perjalananmu.",
    "Pilih naik apa dan tulis jarak sekali jalan. Pulang bisa sama atau berbeda.",
    "Angka Perjalanan di kartumu berubah setelah kamu simpan.",
  ],
  contohJudul: "Contoh hitungan",
  contoh: { ikon: "arrow-square-out", hitungan: "Dari Magelang, mobil, 120 km sekali jalan, pulang-pergi", sub: "240 km × 0,21007 kg per km", kg: "50 kg" } as BarisHitung,
  catatanMobil: "Mobil dihitung untuk satu kendaraan, tidak dibagi penumpang. Pilihan Lainnya belum dihitung.",
  rombonganJudul: "Ternyata ikut rombongan",
  rombongan: "Pilih Kereta rombongan lagi. Hitungannya kembali memakai tiket rombongan.",
};

// [46372] Bagian 6
export const BAGIAN_6 = {
  detailJudul: "Detail keseluruhan",
  detail: "Di bagian bawah halaman, ketuk Detail keseluruhan. Isinya total seluruh acara, jumlah peserta, rata-rata per peserta, jejakmu sebagai pembanding, dan jejak per sumber. Hanya angka, tanpa nama orang lain.",
  katalogJudul: "Katalog emisi",
  katalog: "Di dalamnya, Katalog emisi memuat 13 faktor yang dipakai menghitung, lengkap dengan satuan dan tautan sumbernya. Rumusnya satu: emisi = data kegiatan × faktor emisi.",
  caption: "EMPAT DARI 13 FAKTOR ITU",
  faktor: ["Kereta", "Makan", "Hotel", "Listrik"],
  perluDicek: "Perlu dicek berarti faktor masih angka kerja yang bisa disesuaikan. Emisi hanya dicatat untuk laporan dampak.",
};

// [46434] Bagian 7 (butir langkah dari data/karbon.ts LANGKAH_KECIL_PANDUAN)
export const BAGIAN_7 = { pengantar: "Empat langkah kecil, sesuai yang dihitung di acara ini." };

export type TanyaJawab = { tanya: string; jawab: string };

/*
 * [46495] Bagian 8 dan [46559] Bagian 9. Desain hanya menulis jawaban butir pertama (yang terbuka).
 * Jawaban butir lain disusun dari kalimat desain halaman 14 yang sama persis maknanya
 * (kartu Jejak karbon, Panduan bagian 2 dan 5, Katalog emisi), bukan kalimat baru.
 */
export const BAGIAN_8 = {
  pengantar: "Ketuk pertanyaan untuk membuka jawabannya.",
  daftar: [
    { tanya: "Kenapa angkaku beda dengan temanku?", jawab: "Angka dihitung per orang. Tiket, penghuni kamar, botol, jam laptop, dan perjalanan sendiri berbeda-beda. Beda angka bukan beda nilai." },
    { tanya: "Siapa yang mengubah angkaku?", jawab: "Kamu bisa mengisi perjalanan, kamar, dan makan sendiri. Perangkat diisi panitia dan intern." },
    { tanya: "Datanya dipakai untuk apa?", jawab: "Emisi hanya dicatat untuk laporan dampak." },
    { tanya: "Kenapa ada tanda ≈ atau tulisan tiketmu belum terdata?", jawab: "Kata perkiraan dan tanda ≈ berarti bagian itu masih memakai perkiraan, misalnya tiket atau kamarmu belum terdata." },
    { tanya: "Apakah ada yang harus dibayar atau ditanam?", jawab: "Tidak. Emisi hanya dicatat untuk laporan dampak, tanpa penebusan, pohon, atau kontribusi." },
  ] as TanyaJawab[],
};

export const BAGIAN_9 = {
  pengantar: "Tiga pertanyaan untuk dicoba sendiri. Ketuk untuk melihat jawabannya. Tidak ada nilai.",
  daftar: [
    { tanya: "Botol plastik: siapa yang mengisinya?", jawab: "Panitia dan intern. Kamu cukup mengisi perjalanan, kamar, dan makan." },
    { tanya: "Kamu berangkat naik motor dari rumah. Apa yang kamu lakukan?", jawab: "Buka Isi perjalananmu, pilih Motor, lalu tulis jarak sekali jalan." },
    { tanya: "Angka di kartu berubah sendiri. Apakah itu salah?", jawab: "Tidak. Angkanya berubah saat panitia memperbarui data atau saat kamu menyimpan isian." },
  ] as TanyaJawab[],
  siap: "Siap melihat angkamu? Buka Jejak karbon. Tur singkatnya bisa diulang kapan saja.",
  lihatTur: "Lihat tur lagi",
  bukaJejak: "Buka Jejak karbon",
};

// [45778] [45892] [45964] [45995] Kartu Beranda
export const TEKS_KARTU_BERANDA = { judul: "Jejak karbon", rincian: "Rincian", dariIsianmu: "perkiraan dari isianmu" };
