import { Ikon, type IconName } from "../../../ui";

/* shield-check, list-checks, dan check-claro sudah dipindah ke ui/icons.ts (check-claro diskalakan dari kotak 16). */
export type NamaIkonGame = IconName;

/** Ikon desain dari ui/icons.ts. Dekoratif (aria-hidden). */
export function IkonGame({ nama, ukuran, className }: { nama: NamaIkonGame; ukuran?: number; className?: string }) {
  return <Ikon nama={nama} ukuran={ukuran} className={className} />;
}
