import type { IconPath } from "../../../ui/icons";

/*
 * Ikon kendali-a yang belum ada di ui/icons.ts. shield-check: komponen ikon desain (75671, chip
 * "Penilaian BOD · bobot 60%" di 75660), Phosphor Regular 24 px, path sama dengan ikon-lokal Kuis (15728).
 * Usul: pindahkan ke ui/icons.ts.
 */
export const IKON_LOKAL = {
  "shield-check": [{ d: "M16.5 0L1.5 0C0.672 0 0 0.672 0 1.5L0 6.75C0 11.693 2.393 14.688 4.4 16.33C6.562 18.098 8.712 18.698 8.806 18.724C8.935 18.759 9.071 18.759 9.2 18.724C9.293 18.698 11.441 18.098 13.606 16.33C15.607 14.688 18 11.693 18 6.75L18 1.5C18 0.672 17.328 0 16.5 0ZM16.5 6.75C16.5 10.225 15.219 13.046 12.694 15.133C11.594 16.038 10.344 16.743 9 17.214C7.674 16.751 6.439 16.059 5.351 15.17C2.796 13.079 1.5 10.247 1.5 6.75L1.5 1.5L16.5 1.5L16.5 6.75ZM4.719 9.531C4.426 9.238 4.426 8.762 4.719 8.469C5.012 8.176 5.488 8.176 5.781 8.469L7.5 10.19L12.219 5.469C12.512 5.176 12.988 5.176 13.281 5.469C13.574 5.762 13.574 6.238 13.281 6.531L8.031 11.781C7.89 11.921 7.699 12.001 7.5 12.001C7.301 12.001 7.11 11.921 6.969 11.781L4.719 9.531Z", x: 3, y: 3.75 }],
} satisfies Record<string, IconPath[]>;

export type NamaIkonLokal = keyof typeof IKON_LOKAL;
