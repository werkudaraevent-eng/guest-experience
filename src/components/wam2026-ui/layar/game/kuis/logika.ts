import { KUIS_KAMU, KUIS_POIN, KUIS_SOAL_CONTOH, type OpsiKuis } from "../../../data/game-kuis";

/*
 * Logika murni Kuis live (tanpa React): nilai yang turun mengikuti waktu, kunci jawaban di rute,
 * dan hasil satu soal. Angka awal persis desain: 14 detik lagi = 440 (16502), terkunci 437 (16552),
 * +437, skormu 2.397, skor tim 20.730, timmu menambah 3.410 (16598).
 */

export type Huruf = OpsiKuis["huruf"];

/** Sisa waktu awal di layar Pertanyaan, ms. */
export const SISA_AWAL_MS = KUIS_SOAL_CONTOH.sisaDetik * 1000;
/** Poin turun 10 per detik: 440 pada 14 detik lagi, 300 saat waktu habis (desain: turun sampai 300). */
const POIN_PER_DETIK = (KUIS_SOAL_CONTOH.nilaiSaatIni - KUIS_POIN.benarMin) / KUIS_SOAL_CONTOH.sisaDetik;
/** Lebar isi bilah waktu pada 14 detik lagi (215 dari 358 di desain). */
const BILAH_AWAL = 215 / 358;

/** Nilai jawaban benar saat sisa waktu `sisaMs`. */
export function nilaiSaatIni(sisaMs: number): number {
  const sisa = Math.max(0, Math.min(SISA_AWAL_MS, sisaMs));
  return Math.round(KUIS_POIN.benarMin + (POIN_PER_DETIK * sisa) / 1000);
}

/** Detik yang ditampilkan ("14 detik lagi"), dibulatkan ke atas. */
export function detikTersisa(sisaMs: number): number {
  return Math.max(0, Math.ceil(sisaMs / 1000));
}

/** Proporsi isi bilah waktu, 0 sampai 1. */
export function isiBilah(sisaMs: number): number {
  return (BILAH_AWAL * Math.max(0, Math.min(SISA_AWAL_MS, sisaMs))) / SISA_AWAL_MS;
}

/** Angka dengan titik ribuan: 17320 jadi "17.320". */
export function angka(n: number): string {
  const tanda = n < 0 ? "-" : "";
  return tanda + Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Jawaban terkunci di rute: "a-437". `null` = tidak menjawab (rute "kosong"). */
export type Kunci = { huruf: Huruf; nilai: number } | null;

export const KUNCI_KOSONG = "kosong";
const HURUF: Huruf[] = ["A", "B", "C", "D"];

export function tulisKunci(k: Kunci): string {
  return k ? `${k.huruf.toLowerCase()}-${k.nilai}` : KUNCI_KOSONG;
}

/** Baca kunci dari rute. Rute tidak sah memberi jawaban contoh desain (A, 437). */
export function bacaKunci(teks: string | undefined): Kunci {
  if (teks === KUNCI_KOSONG) return null;
  const m = /^([a-d])-(\d{3})$/.exec(teks ?? "");
  const nilai = m ? Number(m[2]) : NaN;
  if (!m || nilai < KUIS_POIN.benarMin || nilai > KUIS_POIN.benarMaks) {
    return { huruf: KUIS_SOAL_CONTOH.jawaban, nilai: KUIS_SOAL_CONTOH.terkunci };
  }
  return { huruf: HURUF[m[1].charCodeAt(0) - 97], nilai };
}

/** Teks pilihan untuk satu huruf, mis. A jadi "Batu". */
export function teksOpsi(huruf: Huruf): string {
  return KUIS_SOAL_CONTOH.opsi.find((o) => o.huruf === huruf)?.teks ?? "";
}

/** Teks di bawah bilah waktu pada layar Terjawab (16552). */
export function teksTerkunci(k: { huruf: Huruf; nilai: number }): string {
  return `Pilihanmu ${k.huruf} · terkunci ${k.nilai}. Timmu: 7 dari 10 sudah menjawab.`;
}

export type HasilSoal = {
  benar: boolean;
  judul: string;
  poin: number;
  skormu: number;
  skorTim: number;
  tambahTim: number;
};

/**
 * Hasil soal 7. Jawaban benar memberi nilai terkunci; salah atau tidak menjawab memberi 0 (aturan main).
 * Anggota tim lain menyumbang 3.410 - 437 = 2.973, jadi tambahan tim ikut berubah bila poinmu berubah.
 */
export function hasilSoal(k: Kunci): HasilSoal {
  const contoh = KUIS_KAMU.hasilSoal7;
  const sebelum = KUIS_KAMU.sebelumSoal7;
  const benar = k !== null && k.huruf === KUIS_SOAL_CONTOH.jawaban;
  const poin = benar && k ? k.nilai : 0;
  const tambahTim = contoh.tambahTim - contoh.poin + poin;
  const judul = benar ? `Benar, ${teksOpsi(KUIS_SOAL_CONTOH.jawaban)}` : k ? "Salah" : "Tidak menjawab";
  return { benar, judul, poin, skormu: sebelum.skormu + poin, skorTim: sebelum.skorTim + tambahTim, tambahTim };
}
