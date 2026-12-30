import { z } from "zod";
import type { WrappedVideoAdmin } from "./wrapped";

/*
 * Kiriman spesial (owner's decision, 23 Dec 2026): the Undangan Award Night and WAM Wrapped. Admin WAM 2026
 * sets the notification's text, who gets it (the penguji, or everyone Main WAM is on for) and when (now or a
 * set time); it goes out as a note with a push, and the person sees a special card on Beranda until they open
 * it (or until `cardUntil`). A scheduled kiriman goes out the first time anyone loads Beranda or the admin page
 * after its time (there is no cron). Shared by the admin page, its API and the server.
 *
 * Kartu selamat datang di kamar (owner, 28 Dec 2026) is the third one: a short personal card for when people first
 * enter their room. Its text is set in Admin WAM 2026 too, and it is the only one interns can receive (they have a room).
 */

/** In the order of the event, which is also their order in Admin and on Beranda (the first one on top). */
export const SPECIAL_KINDS = ["kamar", "undangan", "wrapped"] as const;
export type SpecialKind = (typeof SPECIAL_KINDS)[number];
export type SpecialAudience = "penguji" | "semua";
export type SpecialStatus = "draf" | "terjadwal" | "terkirim";

export const SPECIAL_LABEL: Record<SpecialKind, string> = {
  kamar: "Kartu selamat datang di kamar",
  undangan: "Undangan Awarding Night",
  wrapped: "WAM 2026 Wrapped",
};

export const TITLE_MAX = 80;
export const BODY_MAX = 200;

/** In a notification's text: each person's nama panggilan stands here on their own phone. */
export const NAME_SLOT = "{nama}";
export const hasNameSlot = (text: string) => text.includes(NAME_SLOT);
export const fillName = (text: string, name: string) => text.replaceAll(NAME_SLOT, name);
/** The same text for the one row everybody shares (the bell): "{nama}, selamat datang" reads "Selamat datang". */
export function withoutName(text: string): string {
  const plain = text.replace(/[,\s]*\{nama\}(?=\s*[.!?]|\s*$)/g, "").replace(/\{nama\}[,\s]*/g, "").trim();
  return plain.charAt(0).toUpperCase() + plain.slice(1);
}

/** What the welcome card says, in the owner's order: after the name, the snacks, the closing wish. No signature (owner, 28 Dec 2026). */
export type WelcomeText = { hello: string; snack: string; wish: string };
export const WELCOME_TEXT: WelcomeText = {
  hello: "selamat datang di kamarmu.",
  snack: "Ada cemilan yang sudah kami siapkan untukmu. Semoga kamu suka.",
  wish: "Selamat menikmati hari-hari di Batu. Semoga kamu senang selama di sini.",
};
/** As long as the card still reads as one card on a phone. */
export const WELCOME_MAX: Record<keyof WelcomeText, number> = { hello: 80, snack: 200, wish: 200 };

/** The stored text (jsonb), each missing or empty part in its approved wording. */
export function welcomeTextOf(stored: unknown): WelcomeText {
  const from = (stored && typeof stored === "object" ? stored : {}) as Record<string, unknown>;
  const part = (key: keyof WelcomeText) => { const value = from[key]; return typeof value === "string" && value.trim() ? value : WELCOME_TEXT[key]; };
  return { hello: part("hello"), snack: part("snack"), wish: part("wish") };
}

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
  /** Its row is not in the database yet (its migration has not run): shown, but nothing can be saved or sent. */
  waiting?: boolean;
  /** kamar only: the card's own text, and whether interns (Navigator WAM) receive it too. */
  card?: WelcomeText;
  interns?: boolean;
};

export type KirimanData = {
  migrated: boolean;
  sends: SpecialSend[];
  /** How many each audience reaches now, interns left out. */
  reach: { penguji: number; semua: number };
  /** How many interns each audience would add. */
  internReach?: { penguji: number; semua: number };
  /** Wrapped's closing BOD video (Video penutup BOD); absent or null when it could not be read. */
  video?: WrappedVideoAdmin | null;
  /** The Undangan Awarding Night's opening video; absent or null when it could not be read. */
  invitationVideo?: WrappedVideoAdmin | null;
};

/** How many people this kiriman reaches with `audience`. */
export const reachOf = (data: Pick<KirimanData, "reach" | "internReach">, audience: SpecialAudience, interns = false) =>
  data.reach[audience] + (interns ? data.internReach?.[audience] ?? 0 : 0);

export function specialStatus(row: { sentAt: string | null; sendAt: string | null }): SpecialStatus {
  if (row.sentAt) return "terkirim";
  return row.sendAt ? "terjadwal" : "draf";
}

/** The card a person sees on Beranda (received, not opened, still in its window). */
export type SpecialCard = { kind: SpecialKind; href: string };

const iso = z.iso.datetime({ offset: true }).nullable();
const line = (key: keyof WelcomeText, empty: string) => z.string().trim().min(1, empty).max(WELCOME_MAX[key]);

export const kirimanInputSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("simpan"),
    kind: z.enum(SPECIAL_KINDS),
    title: z.string().trim().min(1, "Judul notifikasi wajib diisi.").max(TITLE_MAX),
    body: z.string().trim().min(1, "Isi notifikasi wajib diisi.").max(BODY_MAX),
    audience: z.enum(["penguji", "semua"]),
    sendAt: iso,
    cardUntil: iso,
    /** kamar only (the server leaves them out of the others). */
    card: z.object({
      hello: line("hello", "Sapaan di kartu wajib diisi."), snack: line("snack", "Kalimat cemilan wajib diisi."),
      wish: line("wish", "Kalimat penutup wajib diisi."),
    }).optional(),
    interns: z.boolean().optional(),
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
