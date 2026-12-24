import { z } from "zod";
import type { WrappedVideoAdmin } from "./wrapped";

/*
 * Kiriman spesial (owner's decision, 23 Dec 2026): the Undangan Award Night and WAM Wrapped. Admin WAM 2026
 * sets the notification's text, who gets it (the penguji, or everyone Main WAM is on for) and when (now or a
 * set time); it goes out as a note with a push, and the person sees a special card on Beranda until they open
 * it (or until `cardUntil`). A scheduled kiriman goes out the first time anyone loads Beranda or the admin page
 * after its time (there is no cron). Shared by the admin page, its API and the server.
 */

export const SPECIAL_KINDS = ["undangan", "wrapped"] as const;
export type SpecialKind = (typeof SPECIAL_KINDS)[number];
export type SpecialAudience = "penguji" | "semua";
export type SpecialStatus = "draf" | "terjadwal" | "terkirim";

export const SPECIAL_LABEL: Record<SpecialKind, string> = {
  undangan: "Undangan Award Night",
  wrapped: "WAM 2026 Wrapped",
};

export const TITLE_MAX = 80;
export const BODY_MAX = 200;

export type SpecialSend = {
  kind: SpecialKind;
  title: string;
  body: string;
  audience: SpecialAudience;
  /** ISO; null = not scheduled (send it by hand). */
  sendAt: string | null;
  /** ISO; the Beranda card shows until then (null = until opened). */
  cardUntil: string | null;
  sentAt: string | null;
  sentCount: number;
  testSentAt: string | null;
  /** Of the real send (tests not counted). */
  opened: number;
  /** People who received the real send and have not opened it. */
  unopened: number;
  status: SpecialStatus;
};

export type KirimanData = {
  migrated: boolean;
  sends: SpecialSend[];
  /** How many each audience reaches now. */
  reach: { penguji: number; semua: number };
  /** Wrapped's closing BOD video (Video penutup BOD); absent or null when it could not be read. */
  video?: WrappedVideoAdmin | null;
};

export function specialStatus(row: { sentAt: string | null; sendAt: string | null }): SpecialStatus {
  if (row.sentAt) return "terkirim";
  return row.sendAt ? "terjadwal" : "draf";
}

/** The card a person sees on Beranda (received, not opened, still in its window). */
export type SpecialCard = { kind: SpecialKind; href: string };

const iso = z.iso.datetime({ offset: true }).nullable();

export const kirimanInputSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("simpan"),
    kind: z.enum(SPECIAL_KINDS),
    title: z.string().trim().min(1, "Judul notifikasi wajib diisi.").max(TITLE_MAX),
    body: z.string().trim().min(1, "Isi notifikasi wajib diisi.").max(BODY_MAX),
    audience: z.enum(["penguji", "semua"]),
    sendAt: iso,
    cardUntil: iso,
  }),
  /** Send now to the chosen audience (the real send; once). */
  z.object({ action: z.literal("kirim"), kind: z.enum(SPECIAL_KINDS) }),
  /** A test to the penguji only; can repeat. */
  z.object({ action: z.literal("uji"), kind: z.enum(SPECIAL_KINDS) }),
  /** Remind those who received the real send and have not opened it. */
  z.object({ action: z.literal("ingatkan"), kind: z.enum(SPECIAL_KINDS) }),
]);
export type KirimanInput = z.infer<typeof kirimanInputSchema>;

/** "No. 014 / 060": the invitation's running number. */
export function serialLabel(seq: number, total: number): string {
  const width = Math.max(3, String(total).length);
  return `NO. ${String(seq).padStart(width, "0")} / ${String(total).padStart(width, "0")}`;
}
