import { cariOrang } from "../../../data/orang";
import { EVENT } from "../../../data/agenda";

/*
 * Data lokal Rundown live (desain 29, frame 48081 sampai 49310). Sesi tetap dari data/agenda.ts (sesiHari);
 * berkas ini hanya menyimpan keadaan rundown Hari 2 yang berbeda dari agenda peserta: jam selesai yang
 * tertulis di desain, sesi yang sudah dibatalkan atau dipindah, dan riwayat perubahan. Dummy, tidak disimpan.
 */

/** Panitia yang tercatat mengubah jadwal di desain (diubah Galih · 08.05). */
export const PENGUBAH = { nama: cariOrang("galih").panggilan, jam: "08.05" } as const;

/** Jumlah penerima notifikasi Kabari peserta. */
export const PENERIMA_KABAR = EVENT.jumlahPeserta;

export type UbahanSesi = {
  selesai?: string;
  tempat?: string;
  batal?: boolean;
  /** Teks baris "diubah Galih · 08.05". */
  diubah?: string;
};

/** Keadaan awal rundown Hari 2 seperti frame 48081. */
export const UBAHAN_AWAL: Record<string, UbahanSesi> = {
  "h2-makan-siang": { selesai: "13.00" },
  "h2-sesi-kelompok": { selesai: "16.00", batal: true, diubah: `${PENGUBAH.nama} · 07.50` },
  "h2-rehat": { selesai: "16.30", tempat: "Teras lantai 2", diubah: `${PENGUBAH.nama} · 08.05` },
};

export type EntriRiwayat = { id: string; judul: string; isi: string; meta: string; coret?: boolean };

/** Riwayat perubahan sebelum panitia mengubah apa pun (dua baris bawah frame 48894). */
export const RIWAYAT_AWAL: EntriRiwayat[] = [
  { id: "r-rehat", judul: "Rehat kopi", isi: "Tempat Teras lantai 2, tadinya Lobi timur", meta: `${PENGUBAH.nama} · Sel, 5 Jan · 20.15 · dikabari ${PENERIMA_KABAR} orang` },
  { id: "r-kelompok", judul: "Sesi kelompok", isi: "Dibatalkan", meta: `${PENGUBAH.nama} · 07.50 · dikabari ${PENERIMA_KABAR} orang`, coret: true },
];

/** Contoh isian di frame varian (48317, 48465, 54833, 54612, 54728). */
export const CONTOH_UBAH = {
  sesi: "h2-pemaparan",
  geser: { mulai: "08.30", selesai: "12.30" },
  bentrok: { mulai: "08.00", selesai: "13.00", lepas: "h2-makan-siang" },
  besok: { mulai: "08.00", selesai: "00.30" },
  alasan: "Pemaparan butuh waktu lebih panjang.",
  tempatBaru: "Ruang Melati · lantai 2",
} as const;

/** Label hari di pemilih Rundown live (Sel 5 Jan sampai Jum 8 Jan). */
export const HARI_RUNDOWN = [
  { nomor: 1, hari: "Sel", tanggal: "5 Jan" },
  { nomor: 2, hari: "Rab", tanggal: "6 Jan" },
  { nomor: 3, hari: "Kam", tanggal: "7 Jan" },
  { nomor: 4, hari: "Jum", tanggal: "8 Jan" },
] as const;
