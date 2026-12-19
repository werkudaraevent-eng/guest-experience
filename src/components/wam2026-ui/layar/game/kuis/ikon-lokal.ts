import { ICONS } from "../../../ui/icons";

/* list-checks (15730) dan shield-check (15728) sudah dipindah ke ui/icons.ts; nama lokal dipertahankan untuk KuisBersama. */
export const IKON_LOKAL = { "list-checks": ICONS["list-checks"], "shield-check": ICONS["shield-check"] };

export type NamaIkonLokal = keyof typeof IKON_LOKAL;
