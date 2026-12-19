import { useEffect, useState } from "react";
import {
  GTS_ATURAN_TINGKAT, GTS_CONTOH_MENYUSUN, GTS_HASIL_RANI_SESI_1, GTS_SPOT_SESI_1,
  type AturanTingkatGts, type SpotGts, type TingkatGts,
} from "../../../data/game-gts";
import { RUTE } from "../../rute";
import { keDetik, poinTingkat, type PoinTingkat } from "./puzzle";

/*
 * Rute, konstanta lokal, dan simpanan main sesi (sessionStorage) Guess the Spot.
 * Simpanan hanya untuk demo klik-tembus: waktu susun dan jawaban per tingkat. Masuk langsung ke layar tengah alur
 * (dari indeks) memakai hasil Rani di data sebagai cadangan.
 */

const D = RUTE.guessTheSpot;
const S = `${D}/sesi-1`;

/** Pola rute layar GTS (relatif terhadap app/). */
export const RUTE_GTS = {
  hub: D,
  hubBelumDibuka: `${D}/belum-dibuka`,
  hubFotoBelumTerunduh: `${D}/foto-belum-terunduh`,
  pembuka: S,
  pembukaRincian: `${S}/rincian-poin`,
  susun: (t: TingkatGts) => `${S}/susun/${t}`,
  susunIntip: `${S}/susun/2/intip`,
  susunLewatTarget: `${S}/susun/2/lewat-target`,
  fotoUtuh: (t: TingkatGts | ":tingkat") => `${S}/foto-utuh/${t}`,
  tebak: (t: TingkatGts | ":tingkat") => `${S}/tebak/${t}`,
  tebakBenar: (t: TingkatGts | ":tingkat") => `${S}/tebak/${t}/benar`,
  tebakSalah: (t: TingkatGts | ":tingkat") => `${S}/tebak/${t}/salah`,
  hasil: (t: TingkatGts | ":tingkat", benar: boolean) => `${S}/hasil/${t}/${benar ? "benar" : "salah"}`,
  tawaranBonus: (jawaban: "benar" | "salah" | ":jawaban") => `${S}/tawaran-bonus/${jawaban}`,
  rangkuman: `${S}/rangkuman`,
  rangkumanTanpaBonus: `${S}/rangkuman/tanpa-bonus`,
} as const;

/** Teks desain yang berbeda dengan data/ (desain menang). */
export const TEKS_LOKAL = {
  // 73732 P02: "Sekitar 1,5 jam sebelum tiba"; data GTS_SESI[1].kapan menulis "Sekitar 1 jam sebelum tiba".
  sesi2Kapan: "Sekitar 1,5 jam sebelum tiba",
  // 73732 P02 dan 73672 P01: label status anggota (keterangan).
  statusLabel: { selesai: "Selesai", "menunggu-sinkron": "Menunggu sinkron", "belum-main": "Belum main", "tidak-ikut": "Tidak ikut (izin)" },
} as const;

/** Lama intip foto utuh (detik). Desain 104736: jalur sisa 210 dari 350 px sesudah 2 detik, jadi 5 detik. */
export const LAMA_INTIP = 5;
/** Jeda sebelum lanjut otomatis dari Foto utuh ke Tebak, dan dari jawaban ke Hasil (ms). Desain tidak memberi tombol. */
export const JEDA_FOTO_UTUH = 1800;
export const JEDA_JAWABAN = 1800;

/** Foto tiap tingkat. Tingkat 1 dari data; tingkat lain memakai potongan KV seperti catatan desain 75021. */
export const FOTO_TINGKAT: Record<string, { src: string; posisi: string }> = {
  "1": { src: "/dev/wam2026-ui/gts-alun-alun.jpg", posisi: "50% 50%" },
  "2": { src: "/dev/wam2026-ui/kv-shaping-tomorrow.jpg", posisi: "70% 50%" },
  "3": { src: "/dev/wam2026-ui/kv-shaping-tomorrow.jpg", posisi: "0% 50%" },
  "4": { src: "/dev/wam2026-ui/kv-shaping-tomorrow.jpg", posisi: "100% 50%" },
  bonus: { src: "/dev/wam2026-ui/kv-shaping-tomorrow.jpg", posisi: "35% 50%" },
};

export function aturanTingkat(t: TingkatGts): AturanTingkatGts {
  return GTS_ATURAN_TINGKAT.find((a) => a.tingkat === t)!;
}

export function spotTingkat(t: TingkatGts): SpotGts {
  return GTS_SPOT_SESI_1.find((s) => s.tingkat === t)!;
}

/** Keping pas di awal susunan, mengikuti contoh layar Menyusun di desain (9/16, 14/25, 20/36, 31/49, 40/64). */
export function pasAwal(t: TingkatGts): number {
  return GTS_CONTOH_MENYUSUN.find((c) => c.tingkat === t)?.kepingPas.split("/").map(Number)[0] ?? 0;
}

/** "TINGKAT 2 DARI 4" atau "TINGKAT BONUS". */
export function labelTingkat(t: TingkatGts): string {
  return t === "bonus" ? "TINGKAT BONUS" : `TINGKAT ${t} DARI 4`;
}

/* ---------- Simpanan main sesi ---------- */

const KUNCI = "wam2026-ui-gts";
type Simpanan = { waktu: Partial<Record<string, number>>; jawaban: Partial<Record<string, string>> };
const KOSONG: Simpanan = { waktu: {}, jawaban: {} };

export function bacaSimpanan(): Simpanan {
  try {
    if (typeof window === "undefined") return KOSONG;
    const s = JSON.parse(sessionStorage.getItem(KUNCI) ?? "null") as Simpanan | null;
    return s && typeof s === "object" ? { waktu: s.waktu ?? {}, jawaban: s.jawaban ?? {} } : KOSONG;
  } catch {
    return KOSONG;
  }
}

function tulis(s: Simpanan) {
  try {
    sessionStorage.setItem(KUNCI, JSON.stringify(s));
  } catch {
    /* sessionStorage tidak tersedia: alur tetap jalan dengan data cadangan */
  }
}

/**
 * Simpanan dibaca sesudah mount supaya render server dan klien sama (tanpa galat hidrasi).
 * Render pertama memakai cadangan data, lalu hasil main demo bila ada.
 */
export function useSimpanan(): Simpanan {
  const [s, setS] = useState<Simpanan>(KOSONG);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage dibaca sekali sesudah mount supaya hidrasi sama
  useEffect(() => setS(bacaSimpanan()), []);
  return s;
}

/** Mulai sesi baru dari Pembuka: hapus hasil main sebelumnya. */
export function mulaiSesiBaru() {
  tulis(KOSONG);
}

export function simpanWaktu(t: TingkatGts, detik: number) {
  const s = bacaSimpanan();
  tulis({ ...s, waktu: { ...s.waktu, [String(t)]: detik } });
}

export function simpanJawaban(t: TingkatGts, jawaban: string) {
  const s = bacaSimpanan();
  tulis({ ...s, jawaban: { ...s.jawaban, [String(t)]: jawaban } });
}

export type HasilMain = PoinTingkat & { tingkat: TingkatGts; keping: number; detik: number; dipilih: string; benar: boolean };

/** Pilihan contoh untuk layar yang dibuka langsung: jawaban benar, atau jawaban salah Rani (cadangan pilihan salah pertama). */
export function jawabanContoh(t: TingkatGts, benar: boolean): string {
  const spot = spotTingkat(t);
  if (benar) return spot.jawaban;
  const rani = GTS_HASIL_RANI_SESI_1.find((h) => h.tingkat === t)?.jawabanDipilih;
  return rani && rani !== spot.jawaban ? rani : spot.pilihan.find((p) => p !== spot.jawaban)!;
}

/** Simpanan dengan jawaban dari rute bila tingkat itu belum dimainkan di demo ini. */
export function denganJawabanRute(s: Simpanan, t: TingkatGts, benar: boolean | null): Simpanan {
  if (benar === null || s.jawaban[String(t)] !== undefined) return s;
  return { ...s, jawaban: { ...s.jawaban, [String(t)]: jawabanContoh(t, benar) } };
}

/** Hasil satu tingkat: dari simpanan bila ada, selain itu dari hasil Rani di data. */
export function hasilTingkat(t: TingkatGts, s: Simpanan = bacaSimpanan()): HasilMain {
  const cadangan = GTS_HASIL_RANI_SESI_1.find((h) => h.tingkat === t)!;
  const detik = s.waktu[String(t)] ?? keDetik(cadangan.waktu);
  const dipilih = s.jawaban[String(t)] ?? cadangan.jawabanDipilih;
  const benar = dipilih === spotTingkat(t).jawaban;
  const aturan = aturanTingkat(t);
  return { tingkat: t, keping: aturan.keping, detik, dipilih, benar, ...poinTingkat(aturan, detik, benar) };
}

/** Apakah tingkat ini sudah dimainkan di sesi demo ini. */
export function sudahMain(t: TingkatGts, s: Simpanan = bacaSimpanan()): boolean {
  return s.jawaban[String(t)] !== undefined;
}

/** Total poin sesi sebelum tingkat `t` (angka Poin di layar Menyusun). */
export function poinSebelum(t: TingkatGts, s: Simpanan = bacaSimpanan()): number {
  const urut: TingkatGts[] = [1, 2, 3, 4, "bonus"];
  return urut.slice(0, urut.indexOf(t)).reduce((n, x) => n + hasilTingkat(x, s).total, 0);
}

/** Total sesi sampai dan termasuk tingkat `t` (tingkat 1 sampai 4). */
export function totalSampai(t: TingkatGts, s: Simpanan = bacaSimpanan()): number {
  return poinSebelum(t, s) + hasilTingkat(t, s).total;
}
