/*
 * Ikon yang belum ada di ui/icons.ts. Path diekspor (SVG) dari salinan desain:
 * shield-check dari baris Data BOD [85877] frame 40200, grid-nine dari pintasan Bingo [71561] frame 23000.
 * Usulan fondasi: pindahkan keduanya ke ui/icons.ts.
 */

const PATH = {
  "shield-check": {
    t: "translate(3 3.75)",
    d: "M16.5 0L1.5 0C0.672 0 0 0.672 0 1.5L0 6.75C0 11.693 2.393 14.688 4.4 16.33C6.562 18.098 8.712 18.698 8.806 18.724C8.935 18.759 9.071 18.759 9.2 18.724C9.293 18.698 11.441 18.098 13.606 16.33C15.607 14.688 18 11.693 18 6.75L18 1.5C18 0.672 17.328 0 16.5 0ZM16.5 6.75C16.5 10.225 15.219 13.046 12.694 15.133C11.594 16.038 10.344 16.743 9 17.214C7.674 16.751 6.439 16.059 5.351 15.17C2.796 13.079 1.5 10.247 1.5 6.75L1.5 1.5L16.5 1.5L16.5 6.75ZM4.719 9.531C4.426 9.238 4.426 8.762 4.719 8.469C5.012 8.176 5.488 8.176 5.781 8.469L7.5 10.19L12.219 5.469C12.512 5.176 12.988 5.176 13.281 5.469C13.574 5.762 13.574 6.238 13.281 6.531L8.031 11.781C7.89 11.921 7.699 12.001 7.5 12.001C7.301 12.001 7.11 11.921 6.969 11.781L4.719 9.531Z",
  },
  "grid-nine": {
    t: "translate(2.25 4.5)",
    d: "M18 0L1.5 0C0.672 0 0 0.672 0 1.5L0 13.5C0 14.328 0.672 15 1.5 15L18 15C18.828 15 19.5 14.328 19.5 13.5L19.5 1.5C19.5 0.672 18.828 0 18 0ZM7.5 9L7.5 6L12 6L12 9L7.5 9ZM12 10.5L12 13.5L7.5 13.5L7.5 10.5L12 10.5ZM1.5 6L6 6L6 9L1.5 9L1.5 6ZM7.5 4.5L7.5 1.5L12 1.5L12 4.5L7.5 4.5ZM13.5 6L18 6L18 9L13.5 9L13.5 6ZM18 4.5L13.5 4.5L13.5 1.5L18 1.5L18 4.5ZM6 1.5L6 4.5L1.5 4.5L1.5 1.5L6 1.5ZM1.5 10.5L6 10.5L6 13.5L1.5 13.5L1.5 10.5ZM18 13.5L13.5 13.5L13.5 10.5L18 10.5L18 13.5Z",
  },
} as const;

export type NamaIkonLokal = keyof typeof PATH;

/** Ikon lokal 24 px, warna mengikuti `color` induk, tersembunyi dari pembaca layar. */
export function IkonLokal({ nama, ukuran = 24 }: { nama: NamaIkonLokal; ukuran?: number }) {
  const p = PATH[nama];
  return (
    <svg width={ukuran} height={ukuran} viewBox="0 0 24 24" fill="currentColor" aria-hidden focusable="false" style={{ flex: "none" }}>
      <path d={p.d} transform={p.t} />
    </svg>
  );
}
