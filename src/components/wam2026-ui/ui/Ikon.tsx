import { ICONS, type IconName, type IconPath } from "./icons";
import s from "./ui.module.css";

export type { IconName };

type Props = {
  nama: IconName;
  /** Ukuran px, bawaan 24 (desain: 24, 20 untuk panah, 16 di pesan galat, 14 di cuaca agenda). */
  ukuran?: number;
  /** Isi bila ikon berdiri sendiri tanpa teks. Tanpa label, ikon disembunyikan dari pembaca layar. */
  label?: string;
  className?: string;
};

/** Ikon Phosphor Regular dari desain, warna mengikuti `color` induk. */
export function Ikon({ nama, ukuran = 24, label, className }: Props) {
  const paths: readonly IconPath[] = ICONS[nama];
  return (
    <svg
      className={className ? `${s.ikon} ${className}` : s.ikon}
      width={ukuran}
      height={ukuran}
      viewBox="0 0 24 24"
      fill="currentColor"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {paths.map((p, i) => (
        <path key={i} d={p.d} fillRule={p.r ? "evenodd" : undefined} transform={p.t ?? `translate(${p.x ?? 0} ${p.y ?? 0})`} />
      ))}
    </svg>
  );
}
