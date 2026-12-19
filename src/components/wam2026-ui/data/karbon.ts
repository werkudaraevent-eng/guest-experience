/*
 * Jejak karbon: kartu dan halaman peserta (Rani), dasbor seluruh acara, katalog faktor emisi,
 * dan data isian panitia atau intern (rombongan, berangkat sendiri, daftar terisi).
 * Sumber: desain 14 Momen dan Jejak karbon, 30 Jejak karbon diisi panitia dan intern, 11 (kartu Beranda).
 * Angka dan teks persis seperti di desain, termasuk koma desimal.
 */

export type IdBagianKarbon = "kamar" | "perjalanan" | "makan" | "perangkat";

export type BagianKarbon = {
  id: IdBagianKarbon;
  label: string;
  kg: number;
  /** Persen bulat; Perangkat 0 karena tertulis "kurang dari 1%". */
  persen: number;
  teksKg: string;
  teksPersen: string;
  catatan: string;
};

// [45535] Jejak karbon · Rincian dan langkah kecil (urutan seperti desain)
export const RINCIAN_RANI: BagianKarbon[] = [
  { id: "kamar", label: "Kamar", kg: 94, persen: 73, teksKg: "94 kg", teksPersen: "73%", catatan: "3 malam, sekamar 2 orang" },
  { id: "perjalanan", label: "Perjalanan", kg: 12, persen: 9, teksKg: "12 kg", teksPersen: "9%", catatan: "Dari data acara" },
  { id: "makan", label: "Makan & minum", kg: 23, persen: 18, teksKg: "23 kg", teksPersen: "18%", catatan: "12 porsi" },
  { id: "perangkat", label: "Perangkat", kg: 0.7, persen: 0, teksKg: "0,7 kg", teksPersen: "kurang dari 1%", catatan: "5 botol plastik, laptop 6 jam, HP 3× isi daya" },
];

export type IdUbinKarbon = "perjalanan" | "kamar" | "makan" | "botol" | "laptop" | "hp";

export type UbinKarbon = {
  id: IdUbinKarbon;
  /** Label kapital di ubin. */
  label: string;
  nilai: string;
  catatan: string;
  teksKg: string;
  kg: number;
  /** Diisi panitia (Dari data acara) atau dicatat panitia dan intern. */
  sumber: "data-acara" | "dicatat-panitia";
};

// [81741] Jejak karbon · Terisi panitia, baca saja: grid ubin 2 kolom
export const UBIN_RANI: UbinKarbon[] = [
  { id: "perjalanan", label: "PERJALANAN", nilai: "720 km", catatan: "Dari data acara", teksKg: "12 kg", kg: 12, sumber: "data-acara" },
  { id: "kamar", label: "KAMAR", nilai: "3 malam", catatan: "Sekamar 2 orang", teksKg: "94 kg", kg: 94, sumber: "data-acara" },
  { id: "makan", label: "MAKAN", nilai: "12 porsi", catatan: "Dari data acara", teksKg: "23 kg", kg: 23, sumber: "data-acara" },
  { id: "botol", label: "BOTOL PLASTIK", nilai: "5 botol", catatan: "Dicatat panitia", teksKg: "0,5 kg", kg: 0.5, sumber: "dicatat-panitia" },
  { id: "laptop", label: "LAPTOP", nilai: "6 jam", catatan: "Dicatat panitia", teksKg: "0,2 kg", kg: 0.2, sumber: "dicatat-panitia" },
  { id: "hp", label: "ISI DAYA HP", nilai: "3 kali", catatan: "Dicatat panitia", teksKg: "0,0 kg", kg: 0, sumber: "dicatat-panitia" },
];

// [81741], [46698] tur, [45892] kartu Beranda, [5892] kartu Beranda di halaman 11
export const KARBON_RANI = {
  orang: "rani",
  totalKg: 129,
  satuan: "kg CO₂e",
  label: "JEJAK KARBONMU",
  pembanding: "Sekitar rata-rata peserta",
  keterangan: "Perkiraan. Rata-rata peserta 130 kg. Semua angka diisi panitia dan intern.",
  kartuKeterangan: "perkiraan panitia",
  ringkasBeranda: "Kamar 73%, Perjalanan 9%, Makan 18%",
  asalJudul: "Asal angkamu",
  asalTeks: "Diisi panitia dan intern dari tiket, kamar, rundown makan, dan catatan perangkat. Ada yang keliru? Kabari panitia lewat Bantuan.",
  rincian: RINCIAN_RANI,
  ubin: UBIN_RANI,
  /** Data isian di formulir panitia [81931]. */
  isian: { kamar: "214", malam: 3, penghuni: 2, porsi: 12, botol: 5, laptopJam: 6, isiDayaHp: 3, ikutRombongan: true },
  terakhirDicatat: "Terakhir dicatat Alya (intern) · Hari 2, 08.40",
  dicatatOleh: "alya",
};

/** Kartu Beranda: empat angka di kartu sudah terisi [45892]. */
export const KARTU_BERANDA: { label: string; teksKg: string }[] = [
  { label: "Perjalanan", teksKg: "12 kg" },
  { label: "Kamar", teksKg: "94 kg" },
  { label: "Makan", teksKg: "23 kg" },
  { label: "Perangkat", teksKg: "0,7 kg" },
];

// [45778] menunggu panitia, [47101] menunggu data, [45995] dan [47292] offline
export const TEKS_KEADAAN_KARBON = {
  menungguKartu: "Angkamu muncul setelah panitia mengisi datanya.",
  menungguJudul: "Jejakmu belum bisa dihitung",
  menungguTeks: "Menunggu data: angkamu muncul setelah tiket, kamar, dan rundown makan diisi panitia.",
  offline: "Offline. Data terakhir 08.20.",
  modulMati: "Panduan belum tersedia",
};

// [45535] langkah kecil di halaman, [46434] Panduan bagian 7
export const LANGKAH_KECIL = ["Bawa tumbler", "Ambil makan secukupnya", "Matikan AC saat keluar kamar"];
export const LANGKAH_KECIL_PANDUAN: { judul: string; teks: string }[] = [
  { judul: "Bawa tumbler", teks: "Satu botol plastik dihitung 0,1 kg. 5 botol sudah 0,5 kg." },
  { judul: "Ambil makan secukupnya", teks: "Satu porsi dihitung 1,9 kg. Makanan yang tersisa juga menjadi sampah, yang masuk hitungan hotel." },
  { judul: "Matikan AC dan lampu saat keluar kamar", teks: "Setelah tagihan hotel masuk, bagian hotel dihitung dari listrik (0,87 kg per kWh), air, LPG, dan sampah. Hemat di kamar benar-benar terhitung." },
  { judul: "Ikut rombongan bila bisa", teks: "Kereta dihitung 0,0164 kg per penumpang-km. Satu mobil dihitung 0,21007 kg per km untuk seluruh kendaraan." },
];

export const DASAR_HITUNG = "Dihitung dari tiket, kamar, rundown makan, dan catatan perangkat. Semua diisi panitia dan intern.";

// [45606] Jejak karbon · Detail keseluruhan
export const DASBOR_KARBON = {
  judul: "Detail keseluruhan",
  subjudul: "Seluruh acara WAM 2026",
  totalTon: 7.8,
  teksTotal: "7,8 t",
  jumlahPeserta: 60,
  rataRataKg: 130,
  teksRataRata: "130 kg",
  jejakmuKg: 129,
  teksJejakmu: "129 kg",
  perSumber: [
    { label: "Hotel", ton: 5.7, teks: "5,7 t · 73%", persen: 73 },
    { label: "Perjalanan", ton: 0.7, teks: "0,7 t · 9%", persen: 9 },
    { label: "Makan", ton: 1.4, teks: "1,4 t · 18%", persen: 18 },
  ],
};

export type FaktorEmisi = { nama: string; nilai: number; teksNilai: string; satuan: string };

// [45669] Jejak karbon · Katalog emisi: 13 faktor (kg CO₂e)
export const FAKTOR_EMISI: FaktorEmisi[] = [
  { nama: "Kereta", nilai: 0.0164, teksNilai: "0,0164", satuan: "kg per penumpang-km" },
  { nama: "Bus", nilai: 0.89, teksNilai: "0,89", satuan: "kg per bus-km" },
  { nama: "Mobil / minibus", nilai: 0.21007, teksNilai: "0,21007", satuan: "kg per km, dibagi penumpang" },
  { nama: "Motor", nilai: 0.11367, teksNilai: "0,11367", satuan: "kg per km" },
  { nama: "Makan", nilai: 1.9, teksNilai: "1,9", satuan: "kg per porsi" },
  { nama: "Botol plastik", nilai: 0.1, teksNilai: "0,1", satuan: "kg per botol" },
  { nama: "Hotel", nilai: 62.7, teksNilai: "62,7", satuan: "kg per kamar-malam" },
  { nama: "Laptop", nilai: 0.032, teksNilai: "0,032", satuan: "kWh per jam" },
  { nama: "Isi daya HP", nilai: 0.019, teksNilai: "0,019", satuan: "kWh per kali" },
  { nama: "Listrik", nilai: 0.87, teksNilai: "0,87", satuan: "kg per kWh" },
  { nama: "Air", nilai: 0.4, teksNilai: "0,4", satuan: "kg per m³" },
  { nama: "LPG", nilai: 2.94, teksNilai: "2,94", satuan: "kg per kg" },
  { nama: "Sampah", nilai: 0.5, teksNilai: "0,5", satuan: "kg per kg" },
];

export const KATALOG_EMISI = {
  judul: "Katalog emisi",
  subjudul: "Cara kami menghitung jejak karbon WAM",
  rumus: "Emisi = data kegiatan × faktor emisi.",
  penjelasan: "Peserta, kamar, dan tanggal diambil dari WAM. Panitia mengisi tiket kereta, bus, porsi makan, dan tagihan hotel. Hotel memakai perkiraan per kamar-malam sampai tagihan masuk setelah acara. Kendaraan dan kamar dibagi rata. Faktornya sama dengan Jejak karbon Pra WAM.",
  sumber: "KAI 2026 · CO2emissiefactoren 2024 · Scarborough dkk. 2014 · DEFRA 2025 · ESDM 2021 · LBNL 2014 · US EPA · NIH",
  perluDicek: "Faktor masih angka kerja. Emisi hanya dicatat untuk laporan dampak, tanpa penebusan, pohon, atau kontribusi.",
};

export type Kendaraan = "kereta" | "bus" | "mobil" | "motor";

// [82218] Isi jejak karbon · Perjalanan rombongan
export const ROMBONGAN = {
  dari: "Stasiun Tugu Yogyakarta",
  ke: "Malang",
  kendaraan: "kereta" as Kendaraan,
  /** Pilihan kendaraan rombongan, urut seperti desain. */
  pilihanKendaraan: ["Kereta", "Bus", "Mobil / minibus"],
  jarakSekaliJalanKm: 360,
  /** Kolom Orang per kendaraan berisi 30, tersembunyi saat Kereta dipilih. */
  orangPerKendaraan: 30,
  pulangPergi: true,
  ikut: 56,
  berangkatSendiri: 4,
  teksDaftar: "Stasiun Tugu Yogyakarta ke Malang · 56 peserta",
  teksIkut: "56 dari 60 peserta. 4 berangkat sendiri.",
  teksFormulir: "Stasiun Tugu Yogyakarta ke Malang, pulang-pergi",
};

// [82028] Isi jejak karbon · Berangkat sendiri, dicatat panitia atau intern
export const BERANGKAT_SENDIRI = {
  orang: "nanda",
  dariKota: "Surabaya",
  kendaraan: "motor" as Kendaraan,
  pilihanKendaraan: ["Motor", "Mobil / minibus", "Kereta"],
  jarakSekaliJalanKm: 90,
  pulangPergi: true,
  teksPulangPergi: "Pulang dengan cara yang sama",
  kg: 20,
  rumus: "180 km × 0,11 kg per km. Motor dihitung per kendaraan.",
  dicatatOleh: "tegar",
  teksDicatat: "Dicatat atas nama Tegar (intern). Panitia bisa mengubahnya lagi.",
  kamar: "220",
};

export type StatusIsian = "belum" | "terisi" | "menunggu-kirim";

export type IsianPeserta = {
  orang: string;
  status: StatusIsian;
  /** Teks status persis seperti desain (tanpa nama kelompok). */
  keterangan: string;
  kg?: number;
};

// [81827] daftar belum lengkap, [82100] daftar terisi setelah Rani disimpan
export const ISIAN_PESERTA: IsianPeserta[] = [
  { orang: "bagas", status: "belum", keterangan: "Berangkat sendiri, Perangkat belum" },
  { orang: "dimas", status: "belum", keterangan: "Perangkat belum" },
  { orang: "eko", status: "belum", keterangan: "Perangkat belum" },
  { orang: "nanda", status: "belum", keterangan: "Berangkat sendiri, jarak belum" },
  { orang: "putri", status: "belum", keterangan: "Perangkat belum" },
  { orang: "rani", status: "terisi", keterangan: "129 kg", kg: 129 },
  { orang: "laras", status: "terisi", keterangan: "136 kg", kg: 136 },
  { orang: "sari", status: "terisi", keterangan: "124 kg", kg: 124 },
  { orang: "wulan", status: "terisi", keterangan: "131 kg", kg: 131 },
  { orang: "yoga", status: "terisi", keterangan: "127 kg", kg: 127 },
];

// [81827], [82100], [82402], [82567]
export const REKAP_ISIAN = {
  total: 60,
  terisiAwal: 48,
  terisiSesudahSimpan: 49,
  batasPerangkat: "Perangkat dicatat sampai Hari 4, 12.00",
  toastTersimpan: "Tersimpan untuk Rani · 129 kg",
  offline: "Offline. 2 isian menunggu dikirim, terkirim sendiri saat tersambung.",
  /** Saat offline, Bagas dan Dimas berstatus Menunggu kirim dengan "Perangkat dicatat". */
  menungguKirim: ["bagas", "dimas"],
  semuaTerisi: "Semua sudah terisi",
};

// [82296] Isi jejak karbon · Galat simpan
export const GALAT_ISIAN = {
  pesan: "Isian Rani belum tersimpan. Periksa kolom merah, lalu simpan lagi.",
  laptopJam: 90,
  batasLaptopJam: 72,
  petunjuk: "Isi 0 sampai 72 jam.",
};

export function cariFaktor(nama: string): FaktorEmisi | undefined {
  return FAKTOR_EMISI.find((f) => f.nama === nama);
}

export function cariIsian(orang: string): IsianPeserta | undefined {
  return ISIAN_PESERTA.find((i) => i.orang === orang);
}
