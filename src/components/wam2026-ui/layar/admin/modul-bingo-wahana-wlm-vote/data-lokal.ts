import {
  BINGO_KATEGORI,
  BINGO_MISI,
  BINGO_PENGATURAN_AI,
  KIRIM_WLM,
  RUMUS_WLM,
  VOTE_IDE_TERBAIK,
  VOTE_KOSTUM_KANDIDAT,
  VOTE_SESI,
  WAHANA_ATURAN,
  WAHANA_DAFTAR,
  WAHANA_TINGKAT,
  cariOrang,
  type CaraMenilai,
  type KategoriBingo,
  type MisiBingo,
  type SesiVote,
  type TingkatWahana,
} from "../../../data";

/*
 * Data layar admin 34b (Night Bingo, Wahana Jatim Park 1, Kirim poin ke WLM, Vote) yang belum ada di data/.
 * Angka dan teks persis desain. Yang sudah ada di data/ diambil dari sana.
 */

/* ---------- Night Bingo ---------- */

export const URUTAN_KATEGORI: KategoriBingo[] = ["Rides", "Landmark", "Arcade", "Chill"];
export const POIN_KATEGORI: Record<KategoriBingo, number> = Object.fromEntries(BINGO_KATEGORI.map((k) => [k.kategori, k.poin])) as Record<KategoriBingo, number>;

/** Misi admin: misi papan ditambah deskripsi dan syarat AI (95803 Ubah misi). */
export type MisiAdmin = { id: string; judul: string; kategori: KategoriBingo; poin: number; deskripsi: string; syaratAi: string };

export const MISI_BINGO_AWAL: MisiAdmin[] = BINGO_MISI.map((m: MisiBingo) => ({
  id: m.id,
  judul: m.judul,
  kategori: m.kategori,
  poin: m.poin,
  deskripsi: m.deskripsi ?? "",
  syaratAi: m.id === "candid-duo" ? "2 anggota beda departemen" : (m.syarat?.join(", ") ?? ""),
}));

/** Papan 4x4: id misi per posisi (baris demi baris), atau null bila kosong. 95425. */
export const PAPAN_AWAL: (string | null)[] = [...BINGO_MISI].sort((a, b) => a.baris - b.baris || a.kolom - b.kolom).map((m) => m.id);

/** 96315 Papan belum seimbang: Sync Jump dan Speed & Gravity tertukar. */
export const PAPAN_BELUM_SEIMBANG: (string | null)[] = PAPAN_AWAL.map((id) => (id === "sync-jump" ? "speed-gravity" : id === "speed-gravity" ? "sync-jump" : id));
/** Kotak yang disorot di 96315. */
export const SOROT_BELUM_SEIMBANG = ["sync-jump", "2026-squad-shot"];
export const PESAN_BELUM_SEIMBANG =
  "Papan belum seimbang. Baris 2, Kolom 3, dan diagonal kanan punya dua misi Arcade. Baris 4, Kolom 4, dan diagonal kiri punya dua misi Rides. Tukar lagi Sync Jump dan Speed & Gravity.";

export const JAM_BINGO = { jamMain: "Hari 2, 19.30 sampai 21.00", batasKirim: "21.00" };

/** 114749 Pengaturan AI. Alasan pertama ditulis lengkap seperti di desain admin. */
export const PENGATURAN_AI_BINGO: { sahOtomatisMinimal: string; antreanPanitia: string; tolakOtomatisDiBawah: string; kirimUlang: string; alasan: string[] } = {
  sahOtomatisMinimal: BINGO_PENGATURAN_AI.sahOtomatisMinimal,
  antreanPanitia: BINGO_PENGATURAN_AI.antreanPanitia,
  tolakOtomatisDiBawah: BINGO_PENGATURAN_AI.tolakOtomatisDiBawah,
  kirimUlang: `${BINGO_PENGATURAN_AI.kirimUlangPerKotak} kali`,
  alasan: ["Lokasi di luar area Batu Night Spectacular", ...BINGO_PENGATURAN_AI.alasanTolakCepat.slice(1)],
};

/** Periksa papan: tiap baris, kolom, dan dua diagonal berisi tepat satu tiap kategori. */
export function papanSeimbang(papan: (string | null)[], kategoriDari: (id: string) => KategoriBingo | undefined): boolean {
  const garis: number[][] = [];
  for (let i = 0; i < 4; i++) {
    garis.push([0, 1, 2, 3].map((k) => i * 4 + k));
    garis.push([0, 1, 2, 3].map((b) => b * 4 + i));
  }
  garis.push([0, 5, 10, 15], [3, 6, 9, 12]);
  return garis.every((g) => {
    const kat = g.map((p) => (papan[p] ? kategoriDari(papan[p]!) : undefined));
    return kat.every(Boolean) && new Set(kat).size === 4;
  });
}

/* ---------- Wahana Jatim Park 1 ---------- */

export const URUTAN_TINGKAT: TingkatWahana[] = ["Santai", "Seru", "Adrenalin", "Ekstrem"];
export const POIN_TINGKAT: Record<TingkatWahana, number> = Object.fromEntries(WAHANA_TINGKAT.map((t) => [t.tingkat, t.poin])) as Record<TingkatWahana, number>;

export type WahanaAdmin = { id: string; nama: string; tingkat: TingkatWahana; poin: number; slot: number; syaratNaik: string; deskripsi: string; syaratFoto: string; cadangan: boolean };

/** 97177 Daftar dan 97520 Ubah wahana (syarat foto Flying Tornado dari desain). */
export const WAHANA_AWAL: WahanaAdmin[] = WAHANA_DAFTAR.map((w) => ({
  id: w.id,
  nama: w.nama,
  tingkat: w.tingkat,
  poin: w.poin,
  slot: WAHANA_ATURAN.slotPerWahana,
  syaratNaik: w.syaratNaik,
  deskripsi: w.deskripsi ?? "",
  syaratFoto: w.id === "flying-tornado" ? "Duduk, pengaman terpasang, dari luar pagar" : "",
  cadangan: Boolean(w.cadangan),
}));

export const JAM_WAHANA: { jamBuka: string; tinjauan: string; slot: string } = { jamBuka: WAHANA_ATURAN.jamBuka, tinjauan: WAHANA_ATURAN.tinjauanSampai, slot: `${WAHANA_ATURAN.slotPerWahana} per kelompok` };

/* ---------- Kirim poin ke WLM ---------- */

/** 98453: nama dan kelompok persis seperti tertulis di desain; angka dari KIRIM_WLM. Baris terakhir di desain bernama Laras. */
const NAMA_DESAIN = ["dewi", "wira", "rani", "ayu", "putra", "laras"];
const KELOMPOK_DESAIN = ["Tugu", "Coban Rondo", "Paralayang", "Jodipan", "Kayutangan", "Cangar"];
export const BARIS_WLM = KIRIM_WLM.baris.map((b, i) => ({
  nama: cariOrang(NAMA_DESAIN[i]).panggilan,
  kelompok: KELOMPOK_DESAIN[i],
  pribadi: b.pribadi,
  bonus: b.bonus,
  total: b.total,
}));
export const TEKS_WLM = {
  rumus: RUMUS_WLM,
  catatan: KIRIM_WLM.catatan,
  statusSiap: KIRIM_WLM.status,
  catatanSiap: KIRIM_WLM.catatanUrungkan,
  statusTerkirim: "Terkirim ke WLM · Hari 3, 21.32",
  catatanTerkirim: "Urungkan menarik lagi poin WAM 2026 dari WLM semua penerima.",
  galat: "WLM tidak bisa dihubungi. Belum ada poin yang masuk, jadi aman dikirim lagi.",
  belumBisa: "Kirim terbuka sesudah Grand Reveal dan skor final dikunci saat Award Night, Hari 3. Angka di bawah masih sementara.",
  catatanBelumBisa: "Poin dikirim sekali untuk semua kelompok.",
};

/* ---------- Vote ---------- */

export type JenisPilihan = "kelompok" | "orang" | "bebas";
export type IdPemilih = "semua" | "bod" | "panitia";
export const LABEL_PEMILIH: Record<IdPemilih, string> = { semua: "Semua peserta", bod: "BOD", panitia: "Panitia" };
export const LABEL_CARA: Record<CaraMenilai, string> = { "pilih-satu": "Pilih satu", "skala-1-5": "Skala 1 sampai 5", slider: "Slider kriteria" };

export type FormVote = {
  judul: string;
  tujuan: string;
  jenis: JenisPilihan;
  daftarOrang: string[];
  cara: CaraMenilai;
  kriteria: string[];
  pemilih: IdPemilih[];
  bobot: Record<IdPemilih, string>;
  larangan: boolean;
  durasi: string;
  tampilkanJumlah: boolean;
  hasil: "mc" | "langsung";
  masukKlasemen: boolean;
  juara: [string, string, string];
};

export type SesiAdmin = SesiVote & { form: FormVote };

const DASAR_FORM: FormVote = {
  judul: "", tujuan: "", jenis: "orang", daftarOrang: [], cara: "pilih-satu", kriteria: [], pemilih: ["semua"],
  bobot: { semua: "100%", bod: "", panitia: "" }, larangan: true, durasi: "10 menit", tampilkanJumlah: true, hasil: "mc",
  masukKlasemen: false, juara: ["100", "60", "30"],
};

/** Isian sesi vote. Karaoke Battle dari 110458 dan 110825, Kostum terbaik dari 110090. */
const FORM_SESI: Record<string, Partial<FormVote>> = {
  "kostum-terbaik": {
    tujuan: "Pilih peserta dengan kostum paling niat.", jenis: "orang", daftarOrang: VOTE_KOSTUM_KANDIDAT.map((k) => k.idOrang),
    cara: "pilih-satu", pemilih: ["semua"], durasi: "10 menit",
  },
  "karaoke-battle": {
    tujuan: "Nilai penampilan tiap kelompok di malam Karaoke Battle.", jenis: "kelompok", cara: "slider",
    kriteria: ["Vokal dan harmoni", "Aksi panggung dan energi", "Kekompakan dan kreativitas"],
    pemilih: ["bod", "semua"], bobot: { bod: "60%", semua: "40%", panitia: "" }, durasi: "90 detik", masukKlasemen: true,
  },
  "foto-terbaik": { jenis: "bebas", cara: "skala-1-5", pemilih: ["semua"], durasi: "10 menit" },
  "ide-terbaik": { jenis: "kelompok", cara: "slider", kriteria: VOTE_IDE_TERBAIK.kriteria.map((k) => k.judul), pemilih: ["bod"], bobot: { bod: "100%", semua: "", panitia: "" } },
};

export const SESI_VOTE_AWAL: SesiAdmin[] = VOTE_SESI.map((s) => ({
  ...s,
  form: { ...DASAR_FORM, judul: s.judul, masukKlasemen: s.masukKlasemen, ...FORM_SESI[s.id] },
}));

/** 110090 Sesi baru: isian awal persis desain. */
export const FORM_SESI_BARU: FormVote = { ...DASAR_FORM, ...FORM_SESI["kostum-terbaik"], judul: "Kostum terbaik" };

export const TEKS_VOTE = {
  info: "Satu sesi vote untuk satu keperluan. Karaoke Battle memakai sesi vote; urutan tampil dan juri tetap diatur di tab Karaoke Battle.",
  sub: "Peserta hanya melihat jumlah suara masuk. Nilai dan hasil dibuka MC.",
  kosong: "Buat sesi untuk keperluan apa saja, misalnya Karaoke Battle, kostum terbaik, atau foto terbaik.",
};

/** Teks kolom Pilihan dan cara menilai dari isian. */
export function teksPilihan(f: FormVote): string {
  const jenis = f.jenis === "kelompok" ? "Kelompok" : f.jenis === "orang" ? "Orang" : "Foto";
  const cara = f.cara === "pilih-satu" ? "pilih satu" : f.cara === "skala-1-5" ? "skala 1 sampai 5" : `slider ${f.kriteria.length} kriteria`;
  return `${jenis} · ${cara}`;
}

/** Teks kolom Pemilih dari isian, mis. "BOD 60%, semua peserta 40%". */
export function teksPemilih(f: FormVote): string {
  if (f.pemilih.length === 1) return LABEL_PEMILIH[f.pemilih[0]];
  const urut: IdPemilih[] = ["bod", "semua", "panitia"];
  return urut
    .filter((p) => f.pemilih.includes(p))
    .map((p, i) => {
      const label = LABEL_PEMILIH[p];
      return `${i === 0 ? label : label.charAt(0).toLowerCase() + label.slice(1)} ${f.bobot[p]}`.trim();
    })
    .join(", ");
}
