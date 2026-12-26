import { teamPicture } from "@/lib/main-wam/kelompok-gambar";
import { cx } from "./Pressable";
import css from "./group-badge.module.css";
import { TeamImage } from "./TeamImage";

/**
 * Lencana kelompok 1 sampai 6 (OPUS, HAIKU, CARBON, NEON, ASTRA, LUNA): foto tim, atau gambar standarnya selama foto
 * belum ada (TeamImage). Warna dari token --mw-group-1..6 di theme.module.css tetap di belakang gambar; nomornya hanya
 * untuk kelompok di luar enam itu (di sebelah peringkat, nomor terbaca seperti peringkat kedua).
 */
export function GroupBadge({ number, size = "m", shape = "circle", label, className }: {
  number: number;
  /** s 28, m 40, l 56, xl 72 px. */
  size?: "s" | "m" | "l" | "xl";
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
      {!teamPicture(number) && number}
      <TeamImage number={number} />
    </span>
  );
}
