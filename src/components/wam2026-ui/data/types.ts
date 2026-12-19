/*
 * Tipe data dummy aplikasi WAM 2026 (dev-preview). Satu-satunya sumber data untuk semua layar.
 * Isi mengikuti dokumen FigCraft wam-2026-ui-baru (batch 9ai); nama fiktif dari TABEL TOKOH 9ai-b.
 * Tipe khusus satu area (game, momen, dan lainnya) ada di berkas datanya sendiri.
 */

/** Peran yang bisa dipilih di pengalih demo. */
export type Peran = "peserta" | "panitia" | "intern" | "bod" | "fotografer" | "admin";

/** Keadaan hari di pengalih demo: H-3, Hari 1 sampai 4, sesudah acara (Wrapped). */
export type KeadaanHari = "h-3" | "hari-1" | "hari-2" | "hari-3" | "hari-4" | "sesudah";

/** Nomor hari agenda: 0 = tab H-3 (persiapan), 1 sampai 4 = hari acara. */
export type NomorHari = 0 | 1 | 2 | 3 | 4;

export type JenisSesi = "Sesi" | "Makan" | "Perjalanan" | "Game" | "Jeda" | "Persiapan";

/** Ikon cuaca, nama sama dengan ikon di `ui/icons.ts`. */
export type IkonCuaca = "sun" | "cloud-sun" | "cloud" | "cloud-rain" | "cloud-lightning" | "cloud-moon" | "sun-horizon";

/** Status sesi di Agenda dan Beranda (chip status). */
export type StatusSesi = "selesai" | "berlangsung" | "berikutnya" | "mendatang";

export type Departemen = "Kreatif" | "Operasional" | "IT" | "HR" | "Sales" | "Event" | "Finance" | "Manajemen";

/** Jabatan. Pimpinan kelompok = Leader, HOD, GM. */
export type Jabatan = "Staf" | "Leader" | "HOD" | "GM";

export type IdKelompok = "paralayang" | "jodipan" | "tugu" | "kayutangan" | "cangar" | "coban-rondo";

/** Bentuk lencana kelompok (komponen Kelompok/Lencana). */
export type BentukLencana = "bulat" | "kotak" | "lengkung";

export type Kelompok = {
  id: IdKelompok;
  nomor: 1 | 2 | 3 | 4 | 5 | 6;
  nama: string;
  /** Nama token warna lencana di desain, mis. `primary`. */
  warnaToken: string;
  warnaHex: string;
  bentuk: BentukLencana;
  /** Jumlah pimpinan (Leader, HOD, GM) seperti di desain Kelompok. */
  pimpinan: number;
};

export type SeksiPanitia = "Koordinator" | "Acara" | "Kamar" | "Admin" | "Tanpa seksi" | "Tetap";

export type Orang = {
  id: string;
  /** Nama lengkap seperti di TABEL TOKOH. */
  nama: string;
  /** Nama yang dipakai di layar (mis. "Rani"). */
  panggilan: string;
  inisial: string;
  departemen: Departemen | null;
  jabatan: Jabatan | null;
  /** Keterangan jabatan, mis. "Creative Designer". */
  posisi?: string;
  kelompok: IdKelompok | null;
  /** Peran selain peserta. Peserta yang juga panitia tetap ada di kelompok. */
  peranLain: Peran[];
  seksi?: SeksiPanitia;
  kamar?: string;
  temanSekamar?: string;
  /** Catatan dari desain, mis. tidak ikut sesi rapat. */
  catatan?: string;
};

export type Cuaca = { ikon: IkonCuaca; suhu: number };

export type CuacaHari = {
  ikon: IkonCuaca;
  kondisi: string;
  /** Baris kedua kartu cuaca, persis seperti di desain. */
  suhu: string;
  catatan: string;
};

export type ButirCeklis = { id: string; teks: string; tercentang: boolean };

export type IdGame = "guess-the-spot" | "night-bingo" | "karaoke-battle" | "wahana" | "kuis" | "vote";

export type Sesi = {
  id: string;
  hari: NomorHari;
  /** Jam mulai "HH.MM". */
  mulai: string;
  /** Jam selesai "HH.MM". Tanpa nilai: berakhir saat sesi berikutnya mulai. */
  selesai?: string;
  judul: string;
  tempat: string;
  jenis: JenisSesi;
  cuaca: Cuaca;
  /** Absen scan wajah menyala untuk sesi ini. */
  absen: boolean;
  deskripsi?: string;
  dressCode?: string[];
  bawa?: string[];
  ceklis?: ButirCeklis[];
  /** Tautan ke game bila jenis Game. */
  game?: IdGame;
  /** Teks waktu khusus di Detail sesi bila berbeda dari pola biasa. */
  waktuDetail?: string;
};

export type HariAcara = {
  nomor: NomorHari;
  /** Label besar tab hari: "H-3", "5", ... */
  tab: string;
  /** Label kecil tab hari: "2 Jan", "Sel Jan", ... */
  subTab: string;
  /** Tanggal pendek di Detail sesi, mis. "Rab, 6 Jan". */
  tanggal: string;
  /** Jam di status bar pada sampel desain hari itu; dipakai pemilih keadaan sebagai "sekarang". */
  jamSekarang: string;
  cuaca: CuacaHari | null;
};
