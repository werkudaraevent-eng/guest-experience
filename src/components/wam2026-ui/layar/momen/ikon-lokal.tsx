import { Ikon } from "../../ui/Ikon";

/* squares-four, grid-nine, dan shield-check sudah dipindah ke ui/icons.ts; nama lokal dipertahankan untuk Mozaik. */
export type NamaIkonLokal = "squares-four" | "grid-nine" | "shield-check";

export function IkonLokal({ nama, ukuran = 24 }: { nama: NamaIkonLokal; ukuran?: number }) {
  return <Ikon nama={nama} ukuran={ukuran} />;
}
