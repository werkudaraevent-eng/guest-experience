import { cx } from "./Pressable";
import css from "./group-badge.module.css";

/**
 * Lencana nomor kelompok 1 sampai 6 (Paralayang, Jodipan, Tugu, Kayutangan, Cangar, Coban Rondo).
 * Warna diambil dari token --mw-group-1..6 di theme.module.css.
 */
export function GroupBadge({ number, size = "m", shape = "circle", label, className }: {
  number: number;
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
      {number}
    </span>
  );
}
