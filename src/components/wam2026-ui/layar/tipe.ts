import type { ComponentType } from "react";
import type { KeadaanHari, Peran } from "../data/types";
import type { IdTab } from "../ui/shell";

/** Props yang diterima setiap layar. `param` berisi nilai dari pola, mis. `agenda/:id` memberi `{ id }`. */
export type PropsLayar = { param: Record<string, string> };

export type Area = "peserta-inti" | "momen" | "saya" | "game" | "peran" | "admin";

/** Satu layar di aplikasi HP (rute `/dev-preview/wam2026-ui/app/<pola>`). */
export type EntriLayar = {
  /** Pola rute relatif terhadap app/, tanpa garis miring di depan. "" = Beranda. Segmen `:nama` jadi param. */
  pola: string;
  /** Judul di indeks dev-preview. */
  judul: string;
  /** Peran yang memakai layar ini. Pola sama boleh dipakai dua entri asal perannya berbeda. */
  peran: Peran[];
  /** Tab yang menyala. `null` = tab bar disembunyikan (layar detail dengan Top bar). */
  tab: IdTab | null;
  komponen: ComponentType<PropsLayar>;
  /** Id frame desain sumber, mis. "613". Wajib, untuk dicocokkan ulang. */
  frame: string;
  /** Contoh path untuk pola berparam, dipakai indeks. Mis. "agenda/h2-pemaparan". */
  contoh?: string;
  /** Keadaan hari yang dibuka indeks untuk layar ini, mis. "hari-2". */
  keadaan?: KeadaanHari;
};

/** Satu layar admin desktop (rute `/dev-preview/wam2026-ui/admin/<pola>`). */
export type EntriAdmin = {
  pola: string;
  judul: string;
  komponen: ComponentType<PropsLayar>;
  frame: string;
  contoh?: string;
  /** Tempat di menu samping. Tanpa `menu`, layar tidak muncul di menu (mis. layar detail). */
  menu?: { grup: string; label: string };
};

/** Cocokkan segmen rute dengan pola. Mengembalikan param bila cocok. */
export function cocokPola(pola: string, segmen: string[]): Record<string, string> | null {
  const bagian = pola === "" ? [] : pola.split("/");
  if (bagian.length !== segmen.length) return null;
  const param: Record<string, string> = {};
  for (let i = 0; i < bagian.length; i++) {
    const b = bagian[i];
    if (b.startsWith(":")) param[b.slice(1)] = decodeURIComponent(segmen[i]);
    else if (b !== segmen[i]) return null;
  }
  return param;
}

/** Cari entri untuk segmen dan peran. Entri yang memuat peran itu didahulukan; kalau tidak ada, entri pertama yang cocok. */
export function cariEntri<T extends { pola: string; peran?: Peran[] }>(daftar: T[], segmen: string[], peran?: Peran): { entri: T; param: Record<string, string> } | null {
  let cadangan: { entri: T; param: Record<string, string> } | null = null;
  for (const entri of daftar) {
    const param = cocokPola(entri.pola, segmen);
    if (!param) continue;
    if (!peran || !entri.peran || entri.peran.includes(peran)) return { entri, param };
    cadangan ??= { entri, param };
  }
  return cadangan;
}
