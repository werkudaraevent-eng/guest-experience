/*
 * Ikon yang belum ada di ui/icons.ts. Path diekspor dari desain (node 77595 "grid-nine", 32 x 32, Phosphor Regular).
 */

const GRID_NINE =
  "M24 0L2 0C0.895 0 0 0.895 0 2L0 18C0 19.105 0.895 20 2 20L24 20C25.105 20 26 19.105 26 18L26 2C26 0.895 25.105 0 24 0ZM10 12L10 8L16 8L16 12L10 12ZM16 14L16 18L10 18L10 14L16 14ZM2 8L8 8L8 12L2 12L2 8ZM10 6L10 2L16 2L16 6L10 6ZM18 8L24 8L24 12L18 12L18 8ZM24 6L18 6L18 2L24 2L24 6ZM8 2L8 6L2 6L2 2L8 2ZM2 14L8 14L8 18L2 18L2 14ZM24 18L18 18L18 14L24 14L24 18Z";

/** Ikon papan Night Bingo (grid-nine). Warna mengikuti `color` induk. */
export function IkonGrid({ ukuran = 32 }: { ukuran?: number }) {
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 32 32" fill="currentColor" aria-hidden focusable="false">
      <path d={GRID_NINE} transform="translate(3 6)" />
    </svg>
  );
}
