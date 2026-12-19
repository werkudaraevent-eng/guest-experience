import type { IdKelompok, PenampilanKaraoke } from "../../../data";

/** Nilai per kriteria; `null` = belum dipilih. */
export type NilaiKriteria = Record<string, number | null>;

/** Semua kriteria sudah terisi (tombol kirim aktif). */
export function semuaTerisi(nilai: NilaiKriteria, idKriteria: string[]): boolean {
  return idKriteria.every((id) => typeof nilai[id] === "number");
}

/** Rata-rata dibulatkan, atau `null` bila ada kriteria yang belum terisi. Desain: 82, 88, 85 jadi 85. */
export function rataRata(nilai: NilaiKriteria, idKriteria: string[]): number | null {
  if (!semuaTerisi(nilai, idKriteria) || idKriteria.length === 0) return null;
  const jumlah = idKriteria.reduce((t, id) => t + (nilai[id] as number), 0);
  return Math.round(jumlah / idKriteria.length);
}

/** Batasi ke 0 sampai 100 dan bulatkan. */
export function batasiNilai(n: number): number {
  return Math.min(100, Math.max(0, Math.round(n)));
}

/** Persen bilah suara masuk. 42 dari 50 = 84. */
export function persenSuara(masuk: number, dari: number): number {
  return dari > 0 ? Math.round((masuk / dari) * 100) : 0;
}

export type KeadaanUrutan = "selesai" | "dinilai" | "kelompokmu" | "menunggu";
export type BarisUrutan = { urutan: number; kelompok: IdKelompok; keadaan: KeadaanUrutan; status: string };

/**
 * Baris daftar Urutan tampil (75416 P03 dan 75541 P03b) dilihat penonton contoh.
 * `dinilaiKe` = urutan penampilan yang sedang dinilai; `ditutup` = vote penampilan itu sudah ditutup.
 */
export function barisUrutan(
  urutan: PenampilanKaraoke[],
  opsi: { dinilaiKe: number; kelompokmu: IdKelompok; suaraSekarang: number; ditutup: boolean },
): BarisUrutan[] {
  return urutan.map((p) => {
    const dasar = { urutan: p.urutan, kelompok: p.kelompok };
    if (p.kelompok === opsi.kelompokmu) {
      return { ...dasar, keadaan: "kelompokmu", status: opsi.ditutup ? "Kelompokmu · bersiap tampil" : "Kelompokmu · tampil berikutnya" };
    }
    if (p.urutan < opsi.dinilaiKe || (p.urutan === opsi.dinilaiKe && opsi.ditutup)) {
      return { ...dasar, keadaan: "selesai", status: `Selesai · kamu sudah menilai · ${p.suaraAkhir} dari ${p.penonton} suara` };
    }
    if (p.urutan === opsi.dinilaiKe) {
      return { ...dasar, keadaan: "dinilai", status: `Sedang dinilai · kamu sudah menilai · ${opsi.suaraSekarang} dari ${p.penonton} suara` };
    }
    return { ...dasar, keadaan: "menunggu", status: "Menunggu giliran" };
  });
}
