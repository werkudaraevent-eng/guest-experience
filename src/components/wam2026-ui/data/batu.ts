import type { IkonCuaca } from "./types";

/*
 * Kondisi Batu (Batu hari ini) dan Peta sekitar hotel.
 * Sumber: desain 12 Kondisi Batu (semua angka cuaca adalah DATA CONTOH) dan 11 Peta sekitar hotel.
 * Nama hotel tidak tertulis di desain; pin hanya berlabel "Hotel".
 */

export type CuacaPerJam = { jam: string; ikon: IkonCuaca; suhu: string; peluangHujan: string };

export type KondisiBatu = {
  /** Nomor hari agenda. Desain punya sampel Hari 1, 2, dan 4; Hari 3 memakai cuaca Agenda Hari 3. */
  hari: 1 | 2 | 3 | 4;
  keadaan: "normal" | "hujan" | "cerah";
  tanggal: string;
  diperbarui: string;
  suhuSekarang: string;
  ikon: IkonCuaca;
  kondisi: string;
  peluangHujan: string;
  hariIni: string;
  perJam: CuacaPerJam[];
  catatanPerJam: string;
  angin: string;
  kelembapan: string;
  matahariTerbit: string;
  matahariTerbenam: string;
  indeksUv: string;
  catatanUv: string;
};

const jam = (j: string, ikon: IkonCuaca, suhu: string, peluang: string): CuacaPerJam => ({ jam: j, ikon, suhu, peluangHujan: peluang });

// [86409] normal Rab 6 Jan, [86551] hari hujan Sel 5 Jan, [86693] hari cerah Jum 8 Jan
export const KONDISI_BATU: KondisiBatu[] = [
  {
    hari: 1, keadaan: "hujan", tanggal: "Sel 5 Jan", diperbarui: "15.40",
    suhuSekarang: "19°C", ikon: "cloud-rain", kondisi: "Hujan ringan", peluangHujan: "Peluang hujan hari ini 90%",
    hariIni: "Hari ini 18 sampai 25°C. Ada kemungkinan petir sekitar 18.00.",
    perJam: [
      jam("Kini", "cloud-rain", "19°", "90%"), jam("17.00", "cloud-rain", "19°", "80%"), jam("18.00", "cloud-lightning", "18°", "70%"),
      jam("19.00", "cloud-rain", "18°", "60%"), jam("20.00", "cloud", "18°", "40%"), jam("21.00", "cloud-moon", "18°", "30%"),
    ],
    catatanPerJam: "Hujan diperkirakan reda sekitar 20.00.",
    angin: "12 km/jam", kelembapan: "92%", matahariTerbit: "05.20", matahariTerbenam: "17.55",
    indeksUv: "1 · Rendah", catatanUv: "Paling tinggi tadi sekitar 12.00",
  },
  {
    hari: 2, keadaan: "normal", tanggal: "Rab 6 Jan", diperbarui: "08.20",
    suhuSekarang: "21°C", ikon: "cloud", kondisi: "Berawan", peluangHujan: "Peluang hujan hari ini 70%",
    hariIni: "Hari ini 18 sampai 24°C",
    perJam: [
      jam("Kini", "cloud", "21°", "10%"), jam("10.00", "cloud-sun", "23°", "10%"), jam("12.00", "cloud-sun", "24°", "20%"),
      jam("14.00", "cloud-rain", "22°", "60%"), jam("16.00", "cloud-rain", "20°", "70%"), jam("18.00", "cloud", "19°", "40%"),
    ],
    catatanPerJam: "Hujan diperkirakan mulai sekitar 14.00.",
    angin: "8 km/jam", kelembapan: "80%", matahariTerbit: "05.21", matahariTerbenam: "17.56",
    indeksUv: "7 · Tinggi", catatanUv: "Paling tinggi sekitar 12.00",
  },
  {
    // Hari 3 tidak punya frame sendiri: tata letak 86409, angka dari cuaca Agenda Hari 3 (berawan, 18 sampai 24°C, 40%).
    hari: 3, keadaan: "normal", tanggal: "Kam 7 Jan", diperbarui: "10.45",
    suhuSekarang: "21°C", ikon: "cloud", kondisi: "Berawan", peluangHujan: "Peluang hujan hari ini 40%",
    hariIni: "Hari ini 18 sampai 24°C",
    perJam: [
      jam("Kini", "cloud", "21°", "20%"), jam("12.00", "cloud", "23°", "30%"), jam("14.00", "cloud", "24°", "40%"),
      jam("16.00", "cloud", "22°", "40%"), jam("18.00", "cloud", "19°", "30%"), jam("20.00", "cloud-moon", "18°", "20%"),
    ],
    catatanPerJam: "Berawan sepanjang hari.",
    angin: "7 km/jam", kelembapan: "78%", matahariTerbit: "05.21", matahariTerbenam: "17.57",
    indeksUv: "6 · Tinggi", catatanUv: "Paling tinggi sekitar 12.00",
  },
  {
    hari: 4, keadaan: "cerah", tanggal: "Jum 8 Jan", diperbarui: "07.10",
    suhuSekarang: "18°C", ikon: "sun", kondisi: "Cerah", peluangHujan: "Peluang hujan hari ini 10%",
    hariIni: "Hari ini 18 sampai 25°C",
    perJam: [
      jam("Kini", "sun", "18°", "0%"), jam("09.00", "sun", "21°", "0%"), jam("11.00", "sun", "24°", "10%"),
      jam("13.00", "cloud-sun", "25°", "10%"), jam("15.00", "cloud-sun", "24°", "20%"), jam("17.00", "cloud", "22°", "20%"),
    ],
    catatanPerJam: "Cerah sampai siang, berawan mulai sekitar 13.00.",
    angin: "6 km/jam", kelembapan: "70%", matahariTerbit: "05.22", matahariTerbenam: "17.57",
    indeksUv: "8 · Sangat tinggi", catatanUv: "Paling tinggi sekitar 12.00",
  },
];

// [86886] offline, [87032] gagal dimuat, [87076] belum tersedia
export const TEKS_KEADAAN_BATU = {
  judul: "Batu hari ini",
  kota: "Kota Batu",
  offline: "Offline. Data terakhir diperbarui 08.20.",
  gagalJudul: "Cuaca belum bisa dimuat",
  gagalTeks: "Periksa sinyal internetmu, lalu coba lagi.",
  belumJudul: "Cuaca belum tersedia",
  belumTeks: "Prakiraan Kota Batu muncul di sini menjelang acara.",
};

/** Kondisi Batu untuk satu hari. Hari tanpa sampel memakai sampel normal Rab 6 Jan. */
export function cariKondisiBatu(hari: number): KondisiBatu {
  return KONDISI_BATU.find((k) => k.hari === hari) ?? KONDISI_BATU[1];
}

export type KategoriTempat = "makan" | "belanja" | "kesehatan" | "atm" | "ibadah" | "wisata" | "lainnya";

// [2664] Peta/Chip kategori: label dan jumlah tempat per kategori
export const KATEGORI_TEMPAT: { id: KategoriTempat | "semua"; label: string; jumlah: number }[] = [
  { id: "semua", label: "Semua", jumlah: 78 },
  { id: "makan", label: "Makan", jumlah: 12 },
  { id: "belanja", label: "Belanja", jumlah: 12 },
  { id: "kesehatan", label: "Kesehatan", jumlah: 12 },
  { id: "atm", label: "ATM dan bank", jumlah: 12 },
  { id: "ibadah", label: "Ibadah", jumlah: 12 },
  { id: "wisata", label: "Wisata", jumlah: 12 },
  { id: "lainnya", label: "Lainnya", jumlah: 6 },
];

export type Tempat = {
  id: string;
  nama: string;
  kategori: KategoriTempat;
  /** Jarak garis lurus dari hotel, teks persis desain. */
  jarak: string;
  meter: number;
  jalanKaki: string;
  jamBuka: string | null;
  telepon: string | null;
  alamat: string | null;
};

const t = (id: string, nama: string, kategori: KategoriTempat, meter: number, menit: number, extra?: Partial<Tempat>): Tempat => ({
  id, nama, kategori, jarak: `${meter} m`, meter, jalanKaki: `${menit} menit`, jamBuka: null, telepon: null, alamat: null, ...extra,
});

// [3903] Peta · daftar urut jarak (9 tempat bernama), [3039] sheet pin Jawa Timur Park 1
export const TEMPAT: Tempat[] = [
  t("gms-batu", "GMS Batu", "ibadah", 382, 5),
  t("jatim-park-1", "Jawa Timur Park 1", "wisata", 418, 5, {
    jamBuka: "Setiap hari 08.30-16.30",
    telepon: "(0341) 597777",
    alamat: "Jl. Dewi Sartika Atas No.2, Sisir, Kec. Batu, Kota Batu, Jawa Timur 65315",
  }),
  t("masjid-al-zamzami", "Masjid Al-Zamzami", "ibadah", 440, 6),
  t("museum-tubuh", "The Bagong Adventure Museum Tubuh", "wisata", 475, 6),
  t("masjid-al-huda", "Masjid Al - Huda", "ibadah", 557, 7),
  t("mega-science", "Mega Science Center dan Budaya", "wisata", 592, 7),
  t("eateria-branche", "Eateria by Branche Authentic Asian Cuisine", "makan", 606, 8),
  t("eco-active-park", "Eco Active Park", "wisata", 625, 8),
  t("awang-awang", "AWANG-AWANG Sky Lounge", "makan", 697, 9),
];

// [3038] Peta/Sheet tempat, varian DI LUAR PETA; [2865] Pil luar peta
export const TEMPAT_LUAR_PETA = {
  id: "stasiun-malang",
  nama: "Stasiun Malang Kota Baru",
  label: "DI LUAR PETA",
  jarak: "19-21 km",
  catatan: "dari hotel, naik kendaraan. Tidak digambar di peta.",
  pil: "Di luar peta · 1",
};

// [5892] kartu Beranda, [6129] baris Saya, [4132] Sheet pesan, [2700] atribusi
export const PETA = {
  hotel: { nama: null as string | null, labelPin: "Hotel", kota: "Kota Batu" },
  radiusKm: 3,
  judul: "Sekitar hotel",
  kartuJudul: "Sekitar hotel · 3 km",
  kartuTeks: "78 tempat: makan, belanja, kesehatan, ATM, ibadah, wisata.",
  barisSaya: "Peta sekitar hotel",
  teksJarak: "garis lurus dari hotel, sekitar 5 menit jalan kaki",
  atribusi: "Data peta © kontributor OpenStreetMap",
  skala: "1 km",
  lokasiIzinJudul: "Tampilkan lokasimu?",
  lokasiIzinTeks: "Lokasimu hanya dipakai di HP ini dan tidak dikirim ke server.",
  lokasiDitolakJudul: "Lokasi belum menyala",
  lokasiDitolakTeks: "Izin lokasi ditolak. Nyalakan lagi lewat pengaturan HP, lalu ketuk Lokasiku.",
  luarPetaJudul: "Kamu di luar peta",
  luarPetaTeks: "Lokasimu 16,7 km dari hotel, di luar batas 3 km, jadi titikmu tidak digambar.",
  gagalJudul: "Peta belum bisa dimuat",
  gagalTeks: "Daftar tempat tetap bisa dipakai.",
  kosongJudul: "Belum ada tempat di kategori ini",
  kosongTeks: "Pilih kategori lain untuk melihat tempat di sekitar hotel.",
  offline: "Kamu offline. Peta yang terbuka tetap tampil.",
  arahOffline: "Arah butuh internet",
};

export function cariTempat(id: string): Tempat | undefined {
  return TEMPAT.find((x) => x.id === id);
}

export function tempatKategori(k: KategoriTempat | "semua"): Tempat[] {
  return k === "semua" ? TEMPAT : TEMPAT.filter((x) => x.kategori === k);
}
