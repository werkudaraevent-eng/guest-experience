import { cx } from "./Pressable";
import css from "./group-badge.module.css";

/**
 * Lencana nomor kelompok 1 sampai 6 (OPUS, HAIKU, CARBON, NEON, ASTRA, LUNA).
 * Warna diambil dari token --mw-group-1..6 di theme.module.css.
 * `mark` mengganti angka di dalamnya, untuk layar yang juga menampilkan peringkat (Klasemen).
 */
export function GroupBadge({ number, mark, size = "m", shape = "circle", label, className }: {
  number: number;
  mark?: string;
  size?: "s" | "m" | "l";
  shape?: "circle" | "rounded";
  label?: string;
  className?: string;
}) {
  const index = Math.min(6, Math.max(1, Math.round(number) || 1));
  return (
    <span
      className={cx(css.badge, css[`g${index}`], size !== "m" && css[size], shape === "rounded" && css.rounded, className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {mark ?? number}
    </span>
  );
}
