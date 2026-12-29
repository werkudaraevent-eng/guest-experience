/**
 * Kontak panitia and PIC in WAM 2026, hidden for now (owner, 27 Dec 2026: "Kontak pic nya dihilangkan saja dulu").
 * With `false`: no Hubungi button, name or number of a session's PIC, a trip's coordinator or the panitia contacts
 * (umum, kamar, perjalanan) reaches participants, Navigator WAM, BOD, panitia or Moxy; Admin WAM 2026 hides the fields
 * and no longer counts "PIC tiap sesi" as open work. Saved values stay untouched. To bring everything back, set this
 * to `true`; nothing else.
 */
export const CONTACTS_VISIBLE: boolean = false;
