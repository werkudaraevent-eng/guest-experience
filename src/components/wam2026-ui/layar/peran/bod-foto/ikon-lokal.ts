import { ICONS } from "../../../ui/icons";

/* shield-check (84622) dan list-checks (84771) sudah dipindah ke ui/icons.ts; nama lokal dipertahankan untuk bersama.tsx. */
export const IKON_LOKAL = { "shield-check": ICONS["shield-check"][0], "list-checks": ICONS["list-checks"][0] };

export type NamaIkonLokal = keyof typeof IKON_LOKAL;
