import {
  WAHANA_ANGGOTA_PARALAYANG,
  WAHANA_ATURAN,
  WAHANA_DAFTAR,
  WAHANA_INFO,
  WAHANA_SKOR_PARALAYANG,
  WAHANA_SLOT_PARALAYANG,
  WAHANA_TINGKAT,
  type TingkatWahana,
  type Wahana,
} from "../../../data/game-wahana";
import type { IdKelompok } from "../../../data/types";

/*
 * Logika murni tantangan Wahana (tanpa React). Keadaan awal = data 10.45 (desain P03):
 * skor tim = rata-rata poin 10 anggota + bonus. Semua angka dihitung dari slot, supaya sesudah foto sah
 * hasilnya sama dengan desain P04a / P07b (443, 18 wahana, rata-rata 368).
 */

export const PESERTA_DEMO: string = WAHANA_INFO.pesertaContoh ?? "dimas";
export const KELOMPOK_DEMO: IdKelompok = WAHANA_INFO.kelompokContoh ?? "paralayang";
/** Teks kartu dari data, dengan nilai desain bila kosong. */
export const KARTU_WAHANA = { sisa: WAHANA_INFO.kartu?.sisa ?? "Tutup 13.00", tombol: WAHANA_INFO.kartu?.tombol ?? "Buka tantangan" };
export const ANGGOTA = WAHANA_ANGGOTA_PARALAYANG.map((a) => a.idOrang);
const KUOTA = WAHANA_ATURAN.maksPerOrang;
const SLOT_TIM = WAHANA_ATURAN.slotPerWahana;

export type Slot = { sah: string[]; memegang?: string };
export type JenisHasil = "sah" | "ditolak" | "ditinjau";
export type HasilKirim = {
  jenis: JenisHasil;
  wahana: string;
  idOrang: string;
  poin: number;
  skorSebelum: number;
  skorSesudah: number;
};

export type KeadaanWahana = {
  /** Slot per wahana aktif (tanpa wahana tutup). Urutan = urutan daftar di desain. */
  slot: Record<string, Slot>;
  urutan: string[];
  /** Jumlah kiriman bukti per wahana (untuk kesempatan kirim ulang). */
  percobaan: Record<string, number>;
  /** Wahana yang fotonya sedang ditinjau panitia. */
  ditinjau: string[];
  /** Ada foto sah baru sesudah keadaan awal. */
  berubah: boolean;
  hasilTerakhir?: HasilKirim;
};

export function keadaanAwal(): KeadaanWahana {
  const slot: Record<string, Slot> = {};
  for (const s of WAHANA_SLOT_PARALAYANG) slot[s.wahana] = { sah: [...s.sah], memegang: s.memegang };
  return { slot, urutan: WAHANA_SLOT_PARALAYANG.map((s) => s.wahana), percobaan: {}, ditinjau: [], berubah: false };
}

export function cariWahana(id: string): Wahana {
  const w = WAHANA_DAFTAR.find((x) => x.id === id);
  if (!w) throw new Error(`Wahana tidak dikenal: ${id}`);
  return w;
}

/** Warna token per tingkat (titik dan label tingkat di desain). */
export const WARNA_TINGKAT: Record<TingkatWahana, string> = {
  Ekstrem: "var(--w-burgundy)",
  Adrenalin: "var(--w-warning)",
  Seru: "var(--w-honorable-blue)",
  Santai: "var(--w-success)",
};

export const TINGKAT = WAHANA_TINGKAT;

/** Jumlah wahana sah per anggota, urutan chip desain. */
export function hitunganAnggota(k: KeadaanWahana): { idOrang: string; wahana: number }[] {
  return ANGGOTA.map((idOrang) => ({
    idOrang,
    wahana: k.urutan.filter((w) => k.slot[w].sah.includes(idOrang)).length,
  }));
}

export function hitungSkor(k: KeadaanWahana) {
  let total = 0;
  let wahanaSah = 0;
  const tingkat = new Set<TingkatWahana>();
  for (const id of k.urutan) {
    const w = cariWahana(id);
    const n = k.slot[id].sah.length;
    total += n * w.poin;
    wahanaSah += n;
    if (n > 0) tingkat.add(w.tingkat);
  }
  const anggota = hitunganAnggota(k);
  const belumDua = anggota.filter((a) => a.wahana < 2).map((a) => a.idOrang);
  const bonusJelajahTercapai = tingkat.size === TINGKAT.length;
  const bonusKompakTercapai = belumDua.length === 0;
  const rataRata = Math.round(total / ANGGOTA.length);
  const bonus = (bonusJelajahTercapai ? WAHANA_ATURAN.bonusJelajah : 0) + (bonusKompakTercapai ? WAHANA_ATURAN.bonusKompak : 0);
  return { total, wahanaSah, rataRata, skorTim: rataRata + bonus, bonusJelajahTercapai, bonusKompakTercapai, belumDua, anggota };
}

/** Status wahana dari sudut pandang peserta demo. */
export function statusWahana(k: KeadaanWahana, id: string) {
  const s = k.slot[id];
  const sayaSah = s.sah.includes(PESERTA_DEMO);
  const sayaPegang = s.memegang === PESERTA_DEMO;
  const pemegangLain = s.memegang && s.memegang !== PESERTA_DEMO ? s.memegang : undefined;
  const terpakai = s.sah.length + (s.memegang ? 1 : 0);
  return { sayaSah, sayaPegang, pemegangLain, sisa: Math.max(0, SLOT_TIM - terpakai), terpakai };
}

/** Wahana yang slotnya sedang dipegang peserta demo, bila ada. */
export function slotSaya(k: KeadaanWahana): string | undefined {
  return k.urutan.find((w) => k.slot[w].memegang === PESERTA_DEMO);
}

/** Kuota pribadi: jumlah wahana sah peserta demo. */
export function kuotaSaya(k: KeadaanWahana): number {
  return k.urutan.filter((w) => k.slot[w].sah.includes(PESERTA_DEMO)).length;
}

export function bisaAmbil(k: KeadaanWahana, id: string): boolean {
  const st = statusWahana(k, id);
  return !slotSaya(k) && !st.sayaSah && st.sisa > 0 && kuotaSaya(k) < KUOTA;
}

export function ambilSlot(k: KeadaanWahana, id: string): KeadaanWahana {
  if (!bisaAmbil(k, id)) return k;
  return { ...k, slot: { ...k.slot, [id]: { ...k.slot[id], memegang: PESERTA_DEMO } } };
}

export function lepasSlot(k: KeadaanWahana, id: string): KeadaanWahana {
  if (k.slot[id]?.memegang !== PESERTA_DEMO) return k;
  return { ...k, slot: { ...k.slot, [id]: { sah: k.slot[id].sah } } };
}

/** Pemilik foto: pemegang slot (peserta demo sendiri, atau teman yang difotokan). */
export function pemilikFoto(k: KeadaanWahana, id: string): string {
  return k.slot[id]?.memegang ?? PESERTA_DEMO;
}

/**
 * Hasil kiriman bukti, deterministik mengikuti contoh desain:
 * foto untuk teman masuk tinjauan panitia (P07d, sama dengan antrean panitia Froggy · Nadia);
 * kiriman pertama Flying Tornado ditolak (P07c, kesempatan 4 dari 5); kiriman berikutnya sah (P07b).
 */
export function hasilBerikut(k: KeadaanWahana, id: string): JenisHasil {
  if (pemilikFoto(k, id) !== PESERTA_DEMO) return "ditinjau";
  if (id === "flying-tornado" && (k.percobaan[id] ?? 0) === 0) return "ditolak";
  return "sah";
}

/** Terapkan hasil kiriman. Aman dipanggil ulang: foto yang sudah sah tidak dihitung dua kali. */
export function terapkanHasil(k: KeadaanWahana, id: string, jenis: JenisHasil): KeadaanWahana {
  const pemilik = pemilikFoto(k, id);
  const poin = cariWahana(id).poin;
  const skorSebelum = hitungSkor(k).skorTim;
  const percobaan = { ...k.percobaan, [id]: (k.percobaan[id] ?? 0) + 1 };
  if (jenis === "sah") {
    if (k.slot[id].sah.includes(pemilik) && !k.slot[id].memegang) {
      return k.hasilTerakhir?.wahana === id ? k : { ...k, hasilTerakhir: { jenis, wahana: id, idOrang: pemilik, poin, skorSebelum, skorSesudah: skorSebelum } };
    }
    const baru: KeadaanWahana = { ...k, percobaan, berubah: true, slot: { ...k.slot, [id]: { sah: [...k.slot[id].sah, pemilik] } } };
    return { ...baru, ditinjau: baru.ditinjau.filter((w) => w !== id), hasilTerakhir: { jenis, wahana: id, idOrang: pemilik, poin, skorSebelum, skorSesudah: hitungSkor(baru).skorTim } };
  }
  const hasil: HasilKirim = { jenis, wahana: id, idOrang: pemilik, poin, skorSebelum, skorSesudah: skorSebelum };
  if (jenis === "ditinjau") {
    return { ...k, percobaan, ditinjau: k.ditinjau.includes(id) ? k.ditinjau : [...k.ditinjau, id], hasilTerakhir: hasil };
  }
  return { ...k, percobaan, hasilTerakhir: hasil };
}

/** Keadaan sesudah foto Flying Tornado Dimas sah (desain P04a, P07b). */
export function pastikanSesudahFlyingTornado(k: KeadaanWahana): KeadaanWahana {
  if (k.slot["flying-tornado"].sah.includes(PESERTA_DEMO)) return k;
  const pegang = k.slot["flying-tornado"].memegang === PESERTA_DEMO ? k : ambilSlot(lepasSlot(k, slotSaya(k) ?? ""), "flying-tornado");
  return terapkanHasil(pegang, "flying-tornado", "sah");
}

/** Sisa kesempatan kirim ulang sesudah ditolak, mis. "4 dari 5". */
export function sisaKirimUlang(k: KeadaanWahana, id: string): number {
  return Math.max(0, WAHANA_ATURAN.kirimUlang - (k.percobaan[id] ?? 0));
}

export const SKOR_AWAL = WAHANA_SKOR_PARALAYANG;
