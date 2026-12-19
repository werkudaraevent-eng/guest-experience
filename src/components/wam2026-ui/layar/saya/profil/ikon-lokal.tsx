import { Ikon } from "../../../ui/Ikon";

/* shield-check dan grid-nine sudah dipindah ke ui/icons.ts; nama lokal dipertahankan untuk Saya dan Kelompokku. */
export type NamaIkonLokal = "shield-check" | "grid-nine";

/** Ikon 24 px, warna mengikuti `color` induk, tersembunyi dari pembaca layar. */
export function IkonLokal({ nama, ukuran = 24 }: { nama: NamaIkonLokal; ukuran?: number }) {
  return <Ikon nama={nama} ukuran={ukuran} />;
}
