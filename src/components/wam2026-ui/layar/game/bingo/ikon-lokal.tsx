/*
 * Ikon yang belum ada di ui/icons.ts. Path diekspor dari desain (FigCraft, node 112916 "grid-nine"
 * di 76647 P04, petunjuk garis). Usulan: tambahkan ke ui/icons.ts sebagai "grid-nine".
 */

/** Ikon papan (grid-nine, Phosphor Regular) 20 px, warna mengikuti `color` induk. */
export function IkonPapan({ ukuran = 20 }: { ukuran?: number }) {
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 20 20" fill="currentColor" aria-hidden focusable="false">
      <path
        transform="translate(1.875 3.75)"
        d="M15 0L1.25 0C0.56 0 0 0.56 0 1.25L0 11.25C0 11.94 0.56 12.5 1.25 12.5L15 12.5C15.69 12.5 16.25 11.94 16.25 11.25L16.25 1.25C16.25 0.56 15.69 0 15 0ZM6.25 7.5L6.25 5L10 5L10 7.5L6.25 7.5ZM10 8.75L10 11.25L6.25 11.25L6.25 8.75L10 8.75ZM1.25 5L5 5L5 7.5L1.25 7.5L1.25 5ZM6.25 3.75L6.25 1.25L10 1.25L10 3.75L6.25 3.75ZM11.25 5L15 5L15 7.5L11.25 7.5L11.25 5ZM15 3.75L11.25 3.75L11.25 1.25L15 1.25L15 3.75ZM5 1.25L5 3.75L1.25 3.75L1.25 1.25L5 1.25ZM1.25 8.75L5 8.75L5 11.25L1.25 11.25L1.25 8.75ZM15 11.25L11.25 11.25L11.25 8.75L15 8.75L15 11.25Z"
      />
    </svg>
  );
}
