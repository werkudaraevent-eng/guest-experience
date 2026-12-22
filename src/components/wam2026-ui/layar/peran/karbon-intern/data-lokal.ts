import { PESERTA, cariKelompok, cariOrang } from "../../../data/orang";
import type { Orang } from "../../../data/types";
import type { IconName } from "../../../ui";

/*
 * Data lokal sub-area karbon-intern: teks persis desain 30 (Jejak karbon diisi panitia dan intern) dan
 * 31 (Intern) yang berbeda dari atau belum ada di data/. Nama dan kelompok hanya dari data/orang.ts
 * (tabel tokoh menang atas desain bila kelompok di desain berbeda).
 */

/** Satu baris daftar isian jejak karbon. `kelompok` = nama kelompok orang dari orang.ts. */
export type BarisIsian = {
  orang: string;
  nama: string;
  kelompok: string;
  /** Untuk baris belum lengkap: alasan, mis. "Perangkat belum". */
  belum?: string;
  /** Untuk baris terisi. */
  kg?: number;
  /** Teks keadaan offline (Menunggu kirim). */
  menungguKirim?: string;
};

const namaKelompok = (o: Orang) => (o.kelompok ? cariKelompok(o.kelompok).nama : "");

/** Baris dari orang.ts: nama panggilan dan kelompok tidak ditulis tangan. */
const baris = (id: string, isi: Omit<BarisIsian, "orang" | "nama" | "kelompok">): BarisIsian => {
  const o = cariOrang(id);
  return { orang: id, nama: o.panggilan, kelompok: namaKelompok(o), ...isi };
};

// [81827] Belum lengkap (12): lima baris seperti desain.
export const BELUM_PANITIA: BarisIsian[] = [
  baris("bagas", { belum: "Berangkat sendiri, Perangkat belum", menungguKirim: "Perangkat dicatat" }),
  baris("dimas", { belum: "Perangkat belum", menungguKirim: "Perangkat dicatat" }),
  baris("eko", { belum: "Perangkat belum" }),
  baris("nanda", { belum: "Berangkat sendiri, jarak belum" }),
  baris("putri", { belum: "Perangkat belum" }),
];

// [82100] Terisi
export const TERISI_PANITIA: BarisIsian[] = [
  baris("laras", { kg: 136 }),
  baris("sari", { kg: 124 }),
  baris("wulan", { kg: 131 }),
  baris("yoga", { kg: 127 }),
];

// [83349] Intern, kelompok tugasku CARBON dan ASTRA (20). Desain menulis Dimas, Wulan, Yoga, Nanda yang
// menurut orang.ts bukan anggota CARBON atau ASTRA; diganti anggota CARBON dan ASTRA dengan isian yang sama.
export const DAFTAR_INTERN: BarisIsian[] = [
  baris("rangga", { belum: "Perangkat belum" }),
  baris("dewi", { kg: 131 }),
  baris("rina", { belum: "Perangkat belum" }),
  baris("ardi", { belum: "Berangkat sendiri, jarak belum" }),
];

const SEMUA_BARIS = [...BELUM_PANITIA, ...TERISI_PANITIA, ...DAFTAR_INTERN];

/**
 * Baris isian satu orang. Peserta yang tidak tampil di lima baris pertama (mis. Rani di bawah lipatan 81827)
 * tetap bisa diisi lewat formulir [81931]; barisnya dibentuk dari orang.ts dengan nama lengkap seperti judul formulir.
 */
export function cariBarisIsian(id: string): BarisIsian | undefined {
  const ada = SEMUA_BARIS.find((b) => b.orang === id);
  if (ada) return ada;
  const o = PESERTA.find((x) => x.id === id);
  return o ? { orang: id, nama: o.nama, kelompok: namaKelompok(o), belum: "Perangkat belum" } : undefined;
}

export const TEKS_KARBON = {
  judul: "Isi jejak karbon",
  batasPerangkat: "Perangkat dicatat sampai Hari 4, 12.00",
  rombonganJudul: "Perjalanan rombongan",
  semuaKeterangan: "Semua peserta sudah tercatat. Ubah lagi lewat daftar Terisi.",
  semuaIsi: "Tidak ada peserta yang menunggu. Angka di kartu peserta sudah lengkap.",
  bukanJudul: "Hanya untuk panitia dan intern",
  bukanIsi: "Peserta melihat Jejak karbon di Beranda. Minta panitia menambahkan peranmu kalau kamu bertugas mencatat.",
  internKeterangan: "Kamu mencatat untuk CARBON dan ASTRA. Panitia bisa melihat dan mengubah catatanmu.",
  internTerisiAwal: 11,
  internTotal: 20,
  internFilter: "CARBON dan ASTRA",
  rombonganKeterangan: "Berlaku untuk semua peserta yang ikut rombongan. Peserta yang berangkat sendiri dicatat terpisah.",
  simpanRombongan: "Simpan perjalanan rombongan",
  toastRombongan: "Perjalanan rombongan tersimpan",
  makanJudul: "12 porsi",
  makanSub: "Dari sesi makan di rundown",
  kamarSub: "Dibagi 2 penghuni, dari pembagian kamar",
} as const;

/** Angka tetap formulir per orang [81931]: perjalanan rombongan, kamar 3 malam berdua, 12 porsi. */
export const ANGKA_FORMULIR = { rombonganKg: 12, kamarKg: 94, makanKg: 23, malam: 3, batasLaptop: 72 } as const;

/* ---------------------------------- INTERN ---------------------------------- */

// [82668] Beranda (koordinator di desain terbaru: Reza, panitia Seksi Acara)
export const BERANDA_INTERN_DESAIN = {
  koordinator: { orang: "reza", judul: "Koordinator Reza", sub: "Hubungi lewat menu Bantuan", telepon: "0812 xxxx 4410" },
  pengingat: { judul: "Bawa power bank malam ini", sub: "Dari Reza · 07.40 · kru Batu Night Spectacular kumpul di lobi utama 18.30" },
} as const;

export type BarisAgendaIntern = {
  jam: string;
  judul: string;
  tempat: string;
  ikon: IconName;
  suhu: number;
  status: "selesai" | "berlangsung" | "berikutnya" | "terjadwal";
  jenis: string;
  tugasmu: boolean;
};

// [82781] Agenda lengkap Hari 2 (ikon cuaca dan teks persis desain; Night Bingo tutup 21.00)
export const AGENDA_INTERN_H2: BarisAgendaIntern[] = [
  { jam: "05.30", judul: "Kumpul kru", tempat: "Lobi utama · semua intern", ikon: "cloud", suhu: 19, status: "selesai", jenis: "Kru", tugasmu: false },
  { jam: "06.30", judul: "Loading peralatan Aula", tempat: "Pintu samping Aula Utama", ikon: "cloud", suhu: 19, status: "selesai", jenis: "Kru", tugasmu: true },
  { jam: "07.00", judul: "Sarapan", tempat: "Restoran lantai 1", ikon: "cloud", suhu: 19, status: "selesai", jenis: "Makan", tugasmu: false },
  { jam: "08.00", judul: "Pemaparan departemen", tempat: "Aula Utama · lantai 1", ikon: "cloud", suhu: 21, status: "berlangsung", jenis: "Sesi", tugasmu: true },
  { jam: "12.00", judul: "Makan siang", tempat: "Restoran lantai 1", ikon: "cloud-sun", suhu: 24, status: "berikutnya", jenis: "Makan", tugasmu: false },
  { jam: "14.00", judul: "Sesi kelompok", tempat: "Ruang Melati", ikon: "cloud-rain", suhu: 22, status: "terjadwal", jenis: "Sesi", tugasmu: false },
  { jam: "18.30", judul: "Kumpul kru BNS", tempat: "Lobi utama · bus kru 18.45", ikon: "cloud-rain", suhu: 19, status: "terjadwal", jenis: "Kru", tugasmu: true },
  { jam: "19.30", judul: "Night Bingo", tempat: "Batu Night Spectacular · tutup 21.00", ikon: "cloud-rain", suhu: 19, status: "terjadwal", jenis: "Game", tugasmu: true },
];

// [83062] Detail tugas pos-bingo (desain: Game 2, sesuai urutan game 17 Des)
export const DETAIL_POS_BINGO = {
  peran: "Game 2 · kamu bertugas, tidak ikut bermain",
  waktu: "19.30 sampai 21.00",
  kumpul: "Kumpul kru 18.30 di lobi utama",
  tempat: "Batu Night Spectacular",
  pos: "Pos 3, area Lampion",
} as const;

// [83440] Jadwal tugas game (urutan desain: Game 2 Night Bingo, Game 3 Karaoke Battle)
export const JADWAL_GAME_INTERN: { judul: string; keterangan: string; status: "Selesai" | "Tugasmu" }[] = [
  { judul: "Game 1 · Guess the Spot", keterangan: "Hari 1 · di kereta · bantu panitia kereta", status: "Selesai" },
  { judul: "Game 2 · Night Bingo", keterangan: "Hari 2 · 19.30 · jaga pos 3", status: "Selesai" },
  { judul: "Game 3 · Karaoke Battle", keterangan: "Hari 2 malam · dokumentasi", status: "Tugasmu" },
  { judul: "Game 4 · Wahana Jatim Park 1", keterangan: "Hari 3 · 09.00 · jaga pos Sky Ride", status: "Tugasmu" },
];

// [83182] dan [83267] antrean unggah
export type BarisUnggah = { berkas: string; status: "Mengirim" | "Antre" | "Terkirim"; info: string };
export const ANTREAN_UNGGAH: BarisUnggah[] = [
  { berkas: "IMG_3041.jpg", status: "Mengirim", info: "Mengirim 45%" },
  { berkas: "IMG_3042.jpg", status: "Antre", info: "Menunggu giliran" },
  { berkas: "IMG_3040.jpg", status: "Terkirim", info: "Masuk album" },
];
export const ANTREAN_UNGGAH_OFFLINE: BarisUnggah[] = [
  { berkas: "IMG_3043.jpg", status: "Antre", info: "Tersimpan di HP" },
  { berkas: "IMG_3044.jpg", status: "Antre", info: "Tersimpan di HP" },
  { berkas: "IMG_3045.jpg", status: "Antre", info: "Tersimpan di HP" },
];
export const TEKS_UNGGAH = {
  keterangan: "Foto masuk ke album dokumentasi panitia. Peserta melihatnya setelah dipilih fotografer.",
  jangan: "Jangan hapus foto dari galeri sebelum statusnya Masuk album.",
} as const;

// [83620] Saya
export const SAYA_INTERN = {
  seksi: "Intern · seksi Acara",
  kamar: "Lantai 1 · kamar kru",
  perjalanan: "Kereta rombongan Hari 1",
  panduan: "Cara mengisi Jejak karbon dan unggah foto",
} as const;
