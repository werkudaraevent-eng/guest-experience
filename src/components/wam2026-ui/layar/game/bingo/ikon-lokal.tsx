import { Ikon } from "../../../ui/Ikon";

/** Ikon papan (grid-nine dari ui/icons.ts, node desain 112916) 20 px, warna mengikuti `color` induk. */
export function IkonPapan({ ukuran = 20 }: { ukuran?: number }) {
  return <Ikon nama="grid-nine" ukuran={ukuran} />;
}
