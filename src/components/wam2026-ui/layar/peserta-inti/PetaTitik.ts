import type { KategoriTempat } from "../../data/batu";
import { RUTE, app } from "../rute";

/*
 * 78 titik tempat di Peta sekitar hotel, posisi persis frame 2702 (Peta normal).
 * Koordinat dunia relatif terhadap pin Hotel, satuan px desain pada skala awal: 1 km = 59 (Peta/Skala 1 km).
 * `id` terisi untuk 9 tempat bernama di data/batu.ts (jarak cocok dengan desain 3903); titik lain tanpa nama.
 */
export type TitikPeta = { kode: string; kategori: KategoriTempat; x: number; y: number; id?: string };

/** Satu km dalam px desain pada skala awal. */
export const PX_PER_KM = 59;

const t = (kode: string, kategori: KategoriTempat, x: number, y: number, id?: string): TitikPeta => ({ kode, kategori, x, y, id });

export const TITIK_PETA: TitikPeta[] = [
  t("2709", "makan", 12, 33, "eateria-branche"),
  t("2710", "makan", 10, -40, "awang-awang"),
  t("2711", "makan", 9, -42),
  t("2712", "makan", 53, -9),
  t("2713", "makan", 54, -25),
  t("2714", "makan", -21, 56),
  t("2715", "makan", 10, -81),
  t("2716", "makan", -13, -81),
  t("2717", "makan", 72, 42),
  t("2718", "makan", 66, -65),
  t("2719", "makan", 50, -79),
  t("2720", "makan", 110, -23),
  t("2721", "belanja", 46, -14),
  t("2722", "belanja", -2, -49),
  t("2723", "belanja", -5, -58),
  t("2724", "belanja", 67, -23),
  t("2725", "belanja", -5, -71),
  t("2726", "belanja", 49, 55),
  t("2727", "belanja", 68, -62),
  t("2728", "belanja", 77, -53),
  t("2729", "belanja", 71, -64),
  t("2730", "belanja", 68, 68),
  t("2731", "belanja", 87, -46),
  t("2732", "belanja", 80, 66),
  t("2733", "kesehatan", 46, -39),
  t("2734", "kesehatan", 73, -21),
  t("2735", "kesehatan", 10, -86),
  t("2736", "kesehatan", 14, -87),
  t("2737", "kesehatan", 10, -91),
  t("2738", "kesehatan", 55, -75),
  t("2739", "kesehatan", 62, -70),
  t("2740", "kesehatan", 16, -92),
  t("2741", "kesehatan", 76, -61),
  t("2742", "kesehatan", 6, -106),
  t("2743", "kesehatan", -63, -112),
  t("2744", "kesehatan", 110, 135),
  t("2745", "atm", -39, -13),
  t("2746", "atm", 52, 20),
  t("2747", "atm", 52, 22),
  t("2748", "atm", 54, 17),
  t("2749", "atm", 57, -18),
  t("2750", "atm", 60, -15),
  t("2751", "atm", 60, -16),
  t("2752", "atm", -5, -71),
  t("2753", "atm", 63, -66),
  t("2754", "atm", 78, 61),
  t("2755", "atm", 16, -101),
  t("2756", "atm", 9, -104),
  t("2757", "ibadah", -9, -21, "gms-batu"),
  t("2758", "ibadah", -17, -19, "masjid-al-zamzami"),
  t("2759", "ibadah", -32, -6, "masjid-al-huda"),
  t("2760", "ibadah", 48, -18),
  t("2761", "ibadah", 53, 10),
  t("2762", "ibadah", 37, -40),
  t("2763", "ibadah", 17, -67),
  t("2764", "ibadah", 21, -69),
  t("2765", "ibadah", 2, -80),
  t("2766", "ibadah", 81, -27),
  t("2767", "ibadah", 33, -100),
  t("2768", "ibadah", -25, -103),
  t("2769", "wisata", 23, -10, "jatim-park-1"),
  t("2770", "wisata", 24, -15, "museum-tubuh"),
  t("2771", "wisata", 35, -1, "mega-science"),
  t("2772", "wisata", 34, 14, "eco-active-park"),
  t("2773", "wisata", -17, -42),
  t("2774", "wisata", -17, -43),
  t("2775", "wisata", -42, -21),
  t("2776", "wisata", -14, -48),
  t("2777", "wisata", -43, -26),
  t("2778", "wisata", 45, 24),
  t("2779", "wisata", 53, 21),
  t("2780", "wisata", 86, 71),
  t("2781", "lainnya", 66, 20),
  t("2782", "lainnya", -8, -74),
  t("2783", "lainnya", -6, -78),
  t("2784", "lainnya", 74, -43),
  t("2785", "lainnya", 64, -67),
  t("2786", "lainnya", -18, -114),
];

/** Id tanda Hotel untuk `?titik=hotel`. */
export const ID_HOTEL = "hotel";

/**
 * Sesi di LUAR hotel yang punya tanda di Peta. Hanya sesi ini yang memakai tombol "Lihat di peta";
 * sesi di dalam hotel (aula, restoran, kamar, lobi) tidak. `stasiun-malang` membuka sheet DI LUAR PETA.
 * Belum ada tanda untuk Batu Night Spectacular, Stasiun Tugu Yogyakarta, dan Kota Malang.
 */
export const TITIK_SESI: Record<string, string> = {
  "h3-wahana": "jatim-park-1",
  "h1-tiba": "stasiun-malang",
  "h4-pulang": "stasiun-malang",
};

/** Tautan Peta yang langsung memusatkan dan membuka detail tanda `id`. */
export function tautanPeta(id: string): string {
  return `${app(RUTE.peta)}?titik=${encodeURIComponent(id)}`;
}
