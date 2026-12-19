import type { IdKelompok } from "./types";

/*
 * Persona demo Rani (id "rani"): Paralayang, Kreatif, Kamar 214 bersama Sari.
 * Angka pribadi dari desain 06 Layar peserta, 07 Beranda keadaan, 15 Saya: submenu, 16 Saya, 18 Kelompokku,
 * 19 Misi per kelompok. Angka yang sama tampil di semua keadaan Beranda.
 * Kontak (koordinator, bantuan kamar) ada di saya.ts.
 */

export const RANI_ID = "rani";

// [1739] Saya dan [39934] Saya · Peserta: kartu profil dan dua kartu kecil.
export const RANI_PROFIL = {
  orang: RANI_ID,
  /** Baris di bawah nama. */
  jabatanTampil: "Creative Designer · Divisi Kreatif",
  kelompok: "paralayang" as IdKelompok,
  kamar: "214",
  temanSekamar: "sari",
  /** Belum ada foto profil: avatar inisial "R". */
  fotoProfil: null as string | null,
};

export type PersenKarbon = { bagian: "Kamar" | "Perjalanan" | "Makan"; persen: number };

// [613] [7880] [42325] Beranda: kartu MISI · PARALAYANG dan JEJAK KARBON; [23111] [119802] Misi.
export const RANI_ANGKA = {
  poinKelompok: 320,
  misiKelompokSelesai: 4,
  misiKelompokTotal: 13,
  /** "misi mandirimu 90" di Beranda, "+90 poin" di Misi mandiri. */
  poinMisiMandiri: 90,
  misiMandiriSelesai: 2,
  misiMandiriTotal: 6,
  /** [23111] KONTRIBUSIMU: "Kamu ikut mengirim 2 dari 4 misi yang berhasil". */
  kontribusi: { misiDikirim: 2, dariBerhasil: 4, misi: ["foto-kelompok-lengkap", "teman-sekamar"] },
  /** [1739] Mozaik 2026 · 8 fotoku. */
  mozaikFotoku: 8,
  jejakKarbon: {
    totalKg: 129,
    satuan: "kg CO₂e",
    rincian: [
      { bagian: "Kamar", persen: 73 },
      { bagian: "Perjalanan", persen: 9 },
      { bagian: "Makan", persen: 18 },
    ] satisfies PersenKarbon[],
  },
};

// [1929] Wrapped 1 / Poin dan [1950] Wrapped 3 / Penutup (sesudah acara).
export const RANI_WRAPPED = {
  poinKelompok: 320,
  peringkatKelompok: 2,
  jumlahKelompok: 6,
  /** Peringkat Misi (bukan klasemen, yang ke-3): "Misi: Paralayang ke-2 dari 6 kelompok". */
  teksPeringkat: "Misi: Paralayang ke-2 dari 6 kelompok",
  penutup: "Sampai jumpa, Rani",
  karbon: "Jejak karbonmu 129 kg CO₂e, sekitar rata-rata peserta.",
};

// [34958] Kamar · Normal; [35119] Offline.
export const RANI_KAMAR = {
  nomor: "214",
  judul: "Kamar 214",
  lantai: 2,
  sub: "Lantai 2 · 2 orang",
  /** Urutan penghuni; Rani tampil "Rani Wijaya (kamu)". */
  penghuni: [RANI_ID, "sari"],
  checkIn: "Sel, 5 Jan · 17.30",
  checkOut: "Jum, 8 Jan · 10.00",
  dataTerakhir: "08.20",
};

// [35194] Kamar · Profil teman · Terisi (Sari).
export const PROFIL_TEMAN_SEKAMAR = {
  orang: "sari",
  kartuTokoh: { nama: "Ada Lovelace", sub: "Penjelajah · Rare" },
  kenalan: [
    { tanya: "Kamu paling suka ngapain di luar kerjaan?", jawab: "Musik / Kuliner dan masak / Traveling" },
    { tanya: "Lebih spesifiknya? Atau topik yang bikin kamu betah ngobrol berjam-jam.", jawab: "Kopi manual brew dan film lawas" },
    { tanya: "Di acara kelompok, kamu paling nyaman di mana?", jawab: "Kelompok kecil" },
    { tanya: "Makanan atau camilan yang paling kamu suka, apa pun itu?", jawab: "Martabak manis dan es kopi susu" },
  ],
  catatan: "Hanya jawaban bertanda “Rekan bisa lihat ini” yang tampil.",
};

export type Kereta = {
  dari: string;
  ke: string;
  berangkat: string;
  tiba: string;
  durasi: string;
  kelas: string;
  gerbong: string;
  kursi: string;
  catatan: string;
};

const KERETA_CATATAN = "Tunjukkan KTP saat naik kereta.";

// [35771] Perjalanan · Berangkat, [35882] Pulang, [36019] Jam kumpul berubah; peron dan hitung mundur dari [7360] Beranda hari berangkat.
export const RANI_PERJALANAN = {
  berangkat: {
    tab: "Berangkat · Sel, 5 Jan",
    kumpul: "Stasiun Tugu Yogyakarta · 09.00",
    kereta: {
      dari: "Yogyakarta", ke: "Malang", berangkat: "10.00", tiba: "17.00", durasi: "7 jam",
      kelas: "Ekonomi", gerbong: "5", kursi: "12A", catatan: KERETA_CATATAN,
    } satisfies Kereta,
    peron: "3",
    menitLagiBerangkat: 42,
    bus: { nama: "Bus 2", rute: "Stasiun Malang ke hotel · 17.00 sampai 17.30" },
    tibaHotel: "Check-in 17.30 · Kamar 214",
  },
  pulang: {
    tab: "Pulang · Jum, 8 Jan",
    kumpul: "Lobi timur · Bus 2 · 10.00",
    bus: { nama: "Bus 2", rute: "Hotel ke Malang · 10.00, ke stasiun 14.00" },
    kereta: {
      dari: "Malang", ke: "Yogyakarta", berangkat: "15.00", tiba: "20.37", durasi: "5 jam 37 menit",
      kelas: "Ekonomi", gerbong: "5", kursi: "12A", catatan: KERETA_CATATAN,
    } satisfies Kereta,
  },
  /** Keadaan "Jam kumpul berubah · tadinya 09.00". */
  kumpulBerubah: { jamBaru: "08.45", jamLama: "09.00", teks: "Jam kumpul berubah · tadinya 09.00" },
  dataTerakhir: "08.20",
};

// [23000] Peserta · Kelompokku. Anggota dan urutannya dari anggotaKelompok("paralayang") di orang.ts.
export const KELOMPOKKU_RANI = {
  kelompok: "paralayang" as IdKelompok,
  sub: "Kelompok 1 · 10 orang",
  koordinator: null as string | null,
  teksTanpaKoordinator: "Belum ada koordinator",
  pintasan: [
    { judul: "Misi kelompok", sub: "Dikerjakan bersama" },
    { judul: "Bingo", sub: "Isi kotaknya bersama kelompok" },
  ],
};
