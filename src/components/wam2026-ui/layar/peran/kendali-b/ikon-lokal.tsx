import { Ikon } from "../../../ui/Ikon";

/** Ikon papan Night Bingo (grid-nine dari ui/icons.ts, node desain 77595) 32 px. Warna mengikuti `color` induk. */
export function IkonGrid({ ukuran = 32 }: { ukuran?: number }) {
  return <Ikon nama="grid-nine" ukuran={ukuran} />;
}
