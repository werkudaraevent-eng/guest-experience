import { BINGO_MISI, BINGO_PAPAN_PARALAYANG, BINGO_POIN, type KotakBingo, type MisiBingo, type StatusKotakBingo } from "../../../data";
import { RUTE } from "../../rute";

/*
 * Logika murni Night Bingo (tanpa React): keadaan papan per tahap desain, poin, garis, rute antar layar,
 * dan hitung mundur. Semua deterministik: tahap mengikuti frame desain halaman 22.
 */

export const DASAR = RUTE.nightBingo;

/** Rute layar Night Bingo, relatif terhadap app/. */
export const RUTE_BINGO = {
  pembuka: DASAR,
  aturan: `${DASAR}/aturan`,
  papan: `${DASAR}/papan`,
  papanGaris: `${DASAR}/papan/garis`,
  papanCandidSah: `${DASAR}/papan/candid-duo-sah`,
  misi: (id: string) => `${DASAR}/papan/misi/${id}`,
  kamera: (id: string) => `${DASAR}/kamera/${id}`,
  pratinjau: (id: string) => `${DASAR}/papan/pratinjau/${id}`,
  memeriksa: (id: string) => `${DASAR}/papan/memeriksa/${id}`,
  hasil: (id: string) => `${DASAR}/papan/hasil/${id}`,
  garisPertama: `${DASAR}/papan/garis-pertama`,
  ditinjau: `${DASAR}/papan/ditinjau`,
  ditolak: `${DASAR}/papan/ditolak`,
} as const;

/**
 * Tahap papan Kelompok Paralayang, urut waktu:
 * awal = 3 kotak sah (P03), garis-baru = Street Food melengkapi Baris 1 (P09),
 * ditinjau = Candid Duo menunggu panitia (P10), garis = Speed & Gravity ditolak (P11, P12),
 * candid-sah = Candid Duo sah sesudah ditinjau (P13).
 */
export type IdTahap = "awal" | "garis-baru" | "ditinjau" | "garis" | "candid-sah";

const BELUM = (k: KotakBingo): KotakBingo => ({ misi: k.misi, status: "belum" });

export function papanTahap(tahap: IdTahap): KotakBingo[] {
  const akhir = BINGO_PAPAN_PARALAYANG;
  const awal = new Set(["sky-conqueror", "lampion-check", "sharpshooter"]);
  switch (tahap) {
    case "awal":
      return akhir.map((k) => (awal.has(k.misi) ? k : BELUM(k)));
    case "garis-baru":
      return akhir.map((k) => (awal.has(k.misi) || k.misi === "street-food" ? k : BELUM(k)));
    case "ditinjau":
      return akhir.map((k) => (k.status === "ditolak" ? BELUM(k) : k));
    case "garis":
      return akhir.map((k) => ({ ...k }));
    case "candid-sah":
      return akhir.map((k) => (k.misi === "candid-duo" ? { ...k, status: "sah" as const, disetujui: "panitia" as const } : { ...k }));
  }
}

/** Salin papan dengan status satu kotak diganti (mis. kotak yang sedang diperiksa). */
export function ubahStatus(papan: KotakBingo[], misi: string, status: StatusKotakBingo): KotakBingo[] {
  return papan.map((k) => (k.misi === misi ? { ...k, status } : k));
}

export function cariMisi(id: string): MisiBingo | undefined {
  return BINGO_MISI.find((m) => m.id === id);
}

export function cariKotak(papan: KotakBingo[], misi: string): KotakBingo | undefined {
  return papan.find((k) => k.misi === misi);
}

/** Garis lurus papan 4 x 4: 4 baris, 4 kolom, 2 diagonal. */
export type Garis = { id: string; nama: string; misi: string[] };

export const SEMUA_GARIS: Garis[] = (() => {
  const di = (b: number, k: number) => BINGO_MISI.find((m) => m.baris === b && m.kolom === k)!.id;
  const n = [1, 2, 3, 4];
  return [
    ...n.map((b) => ({ id: `baris-${b}`, nama: `Baris ${b}`, misi: n.map((k) => di(b, k)) })),
    ...n.map((k) => ({ id: `kolom-${k}`, nama: `Kolom ${k}`, misi: n.map((b) => di(b, k)) })),
    { id: "diagonal-1", nama: "Diagonal", misi: n.map((i) => di(i, i)) },
    { id: "diagonal-2", nama: "Diagonal", misi: n.map((i) => di(i, 5 - i)) },
  ];
})();

const sahDi = (papan: KotakBingo[]) => new Set(papan.filter((k) => k.status === "sah").map((k) => k.misi));

/** Garis yang keempat kotaknya sudah sah. */
export function garisJadi(papan: KotakBingo[]): Garis[] {
  const sah = sahDi(papan);
  return SEMUA_GARIS.filter((g) => g.misi.every((m) => sah.has(m)));
}

/** Kotak yang termasuk garis jadi (bingkai merah di papan). */
export function kotakGaris(papan: KotakBingo[]): Set<string> {
  return new Set(garisJadi(papan).flatMap((g) => g.misi));
}

/** Poin tim: jumlah poin kotak sah + bonus tiap garis lurus + bonus papan penuh. */
export function poinTim(papan: KotakBingo[]): number {
  const sah = sahDi(papan);
  const kotak = BINGO_MISI.filter((m) => sah.has(m.id)).reduce((t, m) => t + m.poin, 0);
  const penuh = sah.size === BINGO_MISI.length ? BINGO_POIN.papanPenuh : 0;
  return kotak + garisJadi(papan).length * BINGO_POIN.garis + penuh;
}

export function ringkasPapan(papan: KotakBingo[]) {
  return { poin: poinTim(papan), garis: garisJadi(papan).length, sah: sahDi(papan).size, total: papan.length };
}

/** Garis yang akan lengkap bila kotak ini sah (petunjuk di sheet misi). */
export function garisYangDilengkapi(papan: KotakBingo[], misi: string): Garis[] {
  const sah = sahDi(papan);
  if (sah.has(misi)) return [];
  return SEMUA_GARIS.filter((g) => g.misi.includes(misi) && g.misi.every((m) => m === misi || sah.has(m)));
}

/**
 * Hasil verifikasi tiruan sesudah kirim bukti, mengikuti contoh desain:
 * Street Food melengkapi Baris 1 (P09), Candid Duo ditinjau (P10), Speed & Gravity ditolak (P11),
 * misi lain sah otomatis (P08).
 */
export function ruteHasil(misi: string): string {
  if (misi === "street-food") return RUTE_BINGO.garisPertama;
  if (misi === "candid-duo") return RUTE_BINGO.ditinjau;
  if (misi === "speed-gravity") return RUTE_BINGO.ditolak;
  return RUTE_BINGO.hasil(misi);
}

/** Ukuran nama misi di kotak: nama pendek 13 px, nama panjang 12 px (seperti desain). */
export function ukuranNama(judul: string): 12 | 13 {
  return judul.length <= 11 ? 13 : 12;
}

/** "00:41:00" jadi detik. */
export function keDetik(hms: string): number {
  const [j, m, d] = hms.split(":").map(Number);
  return j * 3600 + m * 60 + d;
}

/** Detik jadi "00:41:00". Tidak kurang dari nol. */
export function keHms(detik: number): string {
  const t = Math.max(0, Math.floor(detik));
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(t / 3600))}:${p(Math.floor((t % 3600) / 60))}:${p(t % 60)}`;
}

/** Label kategori dan poin, mis. "Chill · 75 pt". */
export const labelKategori = (m: MisiBingo) => `${m.kategori} · ${m.poin} pt`;

/** Foto tiruan untuk kamera dan pratinjau: foto bukti di data, lalu foto kotak, lalu foto bidik BNS. */
export function fotoMisi(id: string): string {
  const k = BINGO_PAPAN_PARALAYANG.find((x) => x.misi === id);
  return k?.fotoBukti ?? cariMisi(id)?.foto ?? "/dev/wam2026-ui/foto-bidik-lampion.jpg";
}

/** Teks status persetujuan di sheet hasil sah, mis. "Disetujui otomatis · 20.15". */
export function teksDisetujui(k: KotakBingo | undefined): string {
  const cara = k?.disetujui === "panitia" ? "Disetujui panitia" : "Disetujui otomatis";
  return k?.jamKirim ? `${cara} · ${k.jamKirim}` : cara;
}

/**
 * Ke mana ketukan kotak membawa peserta. Papan awal (P03): kotak belum ke sheet misi (P04),
 * kotak sah ke sheet hasil (P08). Papan bergaris (P12, P13): Ditinjau ke P10, Ulangi ke P11,
 * kotak lain dibuka sebagai sheet di tempat (null).
 */
export function ruteKetuk(tahap: IdTahap, kotak: KotakBingo): string | null {
  if (kotak.status === "ditinjau") return RUTE_BINGO.ditinjau;
  if (kotak.status === "ditolak") return RUTE_BINGO.ditolak;
  if (tahap !== "awal") return null;
  if (kotak.status === "sah") return RUTE_BINGO.hasil(kotak.misi);
  if (kotak.status === "belum") return RUTE_BINGO.misi(kotak.misi);
  return null;
}
