import { useSyncExternalStore } from "react";
import { FAKTOR_EMISI, KARBON_RANI, ROMBONGAN, UBIN_RANI, type IdBagianKarbon } from "../../../data/karbon";

/*
 * Isian jejak karbon oleh peserta sendiri (permintaan pemilik 19 Des, seperti versi aplikasi asli).
 * Peserta memilih cara berangkat dan pulang, teman sekamar, dan porsi makan. Perangkat tetap dicatat panitia.
 * Data dummy: disimpan di sessionStorage, tanpa server. Faktor dari Katalog emisi (data/karbon.ts).
 */

export type Moda = "rombongan" | "kereta" | "mobil" | "motor";
export type Perjalanan = { moda: Moda; km: number };
export type Penghuni = 1 | 2 | 3;
export type IsianKarbon = { berangkat: Perjalanan; pulangSama: boolean; pulang: Perjalanan; penghuni: Penghuni; porsi: number };
export type HasilKarbon = Record<IdBagianKarbon, number> & { total: number };

export const PILIHAN_MODA: { nilai: Moda; label: string }[] = [
  { nilai: "rombongan", label: "Kereta rombongan" },
  { nilai: "kereta", label: "Kereta sendiri" },
  { nilai: "mobil", label: "Mobil" },
  { nilai: "motor", label: "Motor" },
];
export const PILIHAN_PENGHUNI: { nilai: Penghuni; label: string }[] = [
  { nilai: 1, label: "Sendiri" },
  { nilai: 2, label: "Berdua" },
  { nilai: 3, label: "Bertiga" },
];

export const MALAM = KARBON_RANI.isian.malam;
export const BATAS_KM = 2000;
export const BATAS_PORSI = 30;

const faktor = (nama: string) => FAKTOR_EMISI.find((f) => f.nama === nama)?.nilai ?? 0;
const FAKTOR_MODA: Record<Exclude<Moda, "rombongan">, number> = {
  kereta: faktor("Kereta"),
  mobil: faktor("Mobil / minibus"),
  motor: faktor("Motor"),
};
/** Botol, laptop, dan isi daya HP: dicatat panitia, tidak diisi peserta. */
export const KG_PERANGKAT = UBIN_RANI.filter((u) => u.sumber === "dicatat-panitia").reduce((n, u) => n + u.kg, 0);

/** Isian awal sama dengan data panitia untuk Rani: kereta rombongan pulang-pergi, sekamar 2, 12 porsi. */
export const ISIAN_AWAL: IsianKarbon = {
  berangkat: { moda: "rombongan", km: ROMBONGAN.jarakSekaliJalanKm },
  pulangSama: true,
  pulang: { moda: "rombongan", km: ROMBONGAN.jarakSekaliJalanKm },
  penghuni: KARBON_RANI.isian.penghuni as Penghuni,
  porsi: KARBON_RANI.isian.porsi,
};

/** Mobil dan motor dihitung per kendaraan (Panduan bagian 5); kereta per penumpang-km. */
export function kgPerjalanan(p: Perjalanan): number {
  if (p.moda === "rombongan") return ROMBONGAN.jarakSekaliJalanKm * faktor("Kereta");
  return Math.max(0, p.km) * FAKTOR_MODA[p.moda];
}

export const pulangDari = (i: IsianKarbon): Perjalanan => (i.pulangSama ? i.berangkat : i.pulang);

export function hitungKarbon(i: IsianKarbon): HasilKarbon {
  const perjalanan = kgPerjalanan(i.berangkat) + kgPerjalanan(pulangDari(i));
  const kamar = (MALAM * faktor("Hotel")) / i.penghuni;
  const makan = Math.max(0, i.porsi) * faktor("Makan");
  const perangkat = KG_PERANGKAT;
  return { perjalanan, kamar, makan, perangkat, total: perjalanan + kamar + makan + perangkat };
}

/** "94 kg" untuk 10 kg ke atas, "0,7 kg" di bawahnya (koma desimal seperti desain). */
export function teksKg(kg: number): string {
  if (kg >= 10) return `${Math.round(kg)} kg`;
  return `${(Math.round(kg * 10) / 10).toFixed(1).replace(".", ",")} kg`;
}

const labelModa = (m: Moda) => PILIHAN_MODA.find((p) => p.nilai === m)?.label ?? "";

/** Catatan singkat baris Perjalanan, mis. "Kereta rombongan, pulang-pergi" atau "Berangkat Mobil 90 km, pulang Motor 90 km". */
export function catatanPerjalanan(i: IsianKarbon): string {
  const satu = (p: Perjalanan) => (p.moda === "rombongan" ? labelModa(p.moda) : `${labelModa(p.moda)} ${p.km} km`);
  const pulang = pulangDari(i);
  if (pulang.moda === i.berangkat.moda && (pulang.moda === "rombongan" || pulang.km === i.berangkat.km)) {
    return pulang.moda === "rombongan" ? `${satu(pulang)}, pulang-pergi` : `${satu(pulang)} sekali jalan, pulang-pergi`;
  }
  return `Berangkat ${satu(i.berangkat)}, pulang ${satu(pulang)}`;
}

export function catatanKamar(i: IsianKarbon): string {
  return i.penghuni === 1 ? `${MALAM} malam, kamar sendiri` : `${MALAM} malam, sekamar ${i.penghuni} orang`;
}

export type GalatIsian = Partial<Record<"kmBerangkat" | "kmPulang" | "porsi", string>>;

export function periksaIsian(i: IsianKarbon): GalatIsian {
  const g: GalatIsian = {};
  const kmSah = (p: Perjalanan) => p.moda === "rombongan" || (Number.isFinite(p.km) && p.km >= 1 && p.km <= BATAS_KM);
  const pesanKm = `Isi 1 sampai ${BATAS_KM} km.`;
  if (!kmSah(i.berangkat)) g.kmBerangkat = pesanKm;
  if (!i.pulangSama && !kmSah(i.pulang)) g.kmPulang = pesanKm;
  if (!Number.isInteger(i.porsi) || i.porsi < 0 || i.porsi > BATAS_PORSI) g.porsi = `Isi 0 sampai ${BATAS_PORSI} porsi.`;
  return g;
}

/* ---------- Simpanan sesi ---------- */

export const KUNCI_SIMPAN = "wam2026-ui:jejak-karbon-peserta";
const PERISTIWA = "wam2026-ui:jejak-karbon";

function baca(): string | null {
  try {
    return window.sessionStorage.getItem(KUNCI_SIMPAN);
  } catch {
    return null;
  }
}

function berlangganan(ubah: () => void) {
  window.addEventListener(PERISTIWA, ubah);
  window.addEventListener("storage", ubah);
  return () => {
    window.removeEventListener(PERISTIWA, ubah);
    window.removeEventListener("storage", ubah);
  };
}

const MODA_SAH: Moda[] = ["rombongan", "kereta", "mobil", "motor"];
const perjalananSah = (p: unknown): p is Perjalanan =>
  typeof p === "object" && p !== null && MODA_SAH.includes((p as Perjalanan).moda) && typeof (p as Perjalanan).km === "number";

export function uraiIsian(mentah: string | null): IsianKarbon | null {
  if (!mentah) return null;
  try {
    const d = JSON.parse(mentah) as IsianKarbon;
    if (!perjalananSah(d.berangkat) || !perjalananSah(d.pulang) || typeof d.pulangSama !== "boolean") return null;
    if (![1, 2, 3].includes(d.penghuni) || typeof d.porsi !== "number") return null;
    return d;
  } catch {
    return null;
  }
}

export function simpanIsian(i: IsianKarbon | null) {
  try {
    if (i) window.sessionStorage.setItem(KUNCI_SIMPAN, JSON.stringify(i));
    else window.sessionStorage.removeItem(KUNCI_SIMPAN);
  } catch {
    /* penyimpanan sesi mati: isian hanya berlaku di layar ini */
  }
  window.dispatchEvent(new Event(PERISTIWA));
}

/** Isian tersimpan peserta, atau null bila angka masih dari data panitia. Server selalu null. */
export function useIsianKarbon(): IsianKarbon | null {
  const mentah = useSyncExternalStore(berlangganan, baca, () => null);
  return uraiIsian(mentah);
}
