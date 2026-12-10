/*
 * The TV's themed cards (9 Dec 2026): the welcome and thank-you screens in the two themes from the
 * signage templates (Casual: warm paper, serif and script; Corporate: Werkudara blue, Montserrat),
 * each in five layouts, and the birthday card in three. All measures are on a 1920 x 1080 canvas,
 * as the templates were drawn; the card scales that canvas to whatever box it is given.
 *
 * "klasik" is the sign the TV had before (the blue welcome sign); it stays a choice.
 */

/** The small line under the name on every signage card. */
export const CARD_SUBTITLE = "Office Visit · Werkudara Group";
export type TvTheme = "klasik" | "casual" | "corporate";
export const TV_THEMES = ["klasik", "casual", "corporate"] as const;
export const TV_THEME_WORD: Record<TvTheme, string> = { klasik: "Klasik", casual: "Casual", corporate: "Corporate" };
export const TV_THEME_HINT: Record<TvTheme, string> = { klasik: "Kartu biru yang lama", casual: "Kertas hangat, huruf serif", corporate: "Biru Werkudara, huruf tegas" };

export type CardTheme = Exclude<TvTheme, "klasik">;
export type CardLayout = "tunggal" | "tengah" | "kolase2" | "kolase3" | "kolase4";
export const CARD_LAYOUTS: readonly CardLayout[] = ["tunggal", "tengah", "kolase2", "kolase3", "kolase4"];
export const CARD_LAYOUT_WORD: Record<CardLayout, string> = { tunggal: "1 foto", tengah: "Lebar", kolase2: "2 foto", kolase3: "3 foto", kolase4: "4 foto" };
export const cardTheme = (value: unknown): TvTheme => (TV_THEMES as readonly unknown[]).includes(value) ? value as TvTheme : "klasik";
export const cardLayout = (value: unknown): CardLayout => (CARD_LAYOUTS as readonly unknown[]).includes(value) ? value as CardLayout : "tunggal";

/** A photo placed in a slot: its address and the point that stays in view when the slot crops it (percent of its width and height). */
export type TvPhoto = { src: string; x: number; y: number };
export const MOST_PHOTOS = 4;

export type Slot = { x: number; y: number; w: number; h: number };
const slot = (x: number, y: number, w: number, h: number): Slot => ({ x, y, w, h });

/** Where the photos go, per theme and layout. The frame around each slot is in the card's top layer. */
export const CARD_SLOTS: Record<CardTheme, Record<CardLayout, Slot[]>> = {
  corporate: {
    tunggal: [slot(800, 0, 1120, 1080)],
    tengah: [slot(0, 0, 1920, 1080)],
    kolase2: [slot(820, 160, 520, 700), slot(1360, 240, 480, 700)],
    kolase3: [slot(820, 120, 600, 840), slot(1440, 120, 400, 410), slot(1440, 550, 400, 410)],
    kolase4: [slot(820, 130, 500, 400), slot(1340, 130, 500, 400), slot(820, 550, 500, 400), slot(1340, 550, 500, 400)],
  },
  casual: {
    tunggal: [slot(180, 190, 940, 620)],
    tengah: [slot(470, 440, 980, 540)],
    kolase2: [slot(820, 140, 700, 480), slot(1180, 470, 620, 430)],
    kolase3: [slot(800, 170, 560, 740), slot(1380, 170, 420, 360), slot(1380, 550, 420, 360)],
    kolase4: [slot(800, 160, 480, 360), slot(1300, 160, 480, 360), slot(800, 540, 480, 360), slot(1300, 540, 480, 360)],
  },
};
export const photoCount = (layout: CardLayout) => CARD_SLOTS.casual[layout].length;

export type BirthdayLayout = "klasik" | "simetris" | "editorial";
export const BIRTHDAY_LAYOUTS: readonly BirthdayLayout[] = ["klasik", "simetris", "editorial"];
/** Where the person stands: the silhouette's own box in each template (640 x 820 picture, /tv/kartu/siluet.png). The photo takes its shape. */
export const BIRTHDAY_SLOTS: Record<BirthdayLayout, Slot> = {
  klasik: slot(193, 150, 593, 760),
  simetris: slot(679, 160, 562, 720),
  editorial: slot(1198, 130, 624, 800),
};

type Box = { x: number; y: number; w: number; align: "left" | "right" | "center" };
/** Where the birthday card's parts sit, per layout. */
export const BIRTHDAY_TEXT: Record<BirthdayLayout, { logo: { x: number; y: number; h: number }; name: Box; date: Box; wish: Box; footer: { x: number; y: number; align: "left" | "center" } }> = {
  klasik: { logo: { x: 960, y: 90, h: 110 }, name: { x: 960, y: 250, w: 690, align: "left" }, date: { x: 1660, y: 252, w: 130, align: "right" }, wish: { x: 960, y: 560, w: 800, align: "left" }, footer: { x: 960, y: 1000, align: "left" } },
  simetris: { logo: { x: 918, y: 70, h: 100 }, name: { x: 100, y: 330, w: 500, align: "right" }, date: { x: 1330, y: 330, w: 500, align: "left" }, wish: { x: 1330, y: 480, w: 480, align: "left" }, footer: { x: 960, y: 1010, align: "center" } },
  editorial: { logo: { x: 150, y: 90, h: 100 }, name: { x: 520, y: 250, w: 640, align: "left" }, date: { x: 130, y: 240, w: 360, align: "left" }, wish: { x: 520, y: 600, w: 640, align: "left" }, footer: { x: 130, y: 1000, align: "left" } },
};
/** Each person always gets the same one of the three layouts, so a card does not change between its showings, and the TV does not repeat one look all day. */
export function birthdayLayout(name: string): BirthdayLayout {
  let sum = 0;
  for (const letter of name.trim().toLowerCase()) sum += letter.charCodeAt(0);
  return BIRTHDAY_LAYOUTS[sum % BIRTHDAY_LAYOUTS.length];
}
export const BIRTHDAY_NAME_SCALES = [1, 0.85, 0.7, 0.56] as const;
export const BIRTHDAY_WISH_SCALES = [1, 0.84, 0.7, 0.58] as const;
export const birthdayNameScale = (name: string) => name.length <= 16 ? BIRTHDAY_NAME_SCALES[0] : name.length <= 30 ? BIRTHDAY_NAME_SCALES[1] : name.length <= 46 ? BIRTHDAY_NAME_SCALES[2] : BIRTHDAY_NAME_SCALES[3];
export const birthdayWishScale = (wish: string) => wish.length <= 170 ? BIRTHDAY_WISH_SCALES[0] : wish.length <= 270 ? BIRTHDAY_WISH_SCALES[1] : wish.length <= 420 ? BIRTHDAY_WISH_SCALES[2] : BIRTHDAY_WISH_SCALES[3];

/** Where a card's words sit: the column they run in, and which way they line up. */
export type CardText = { x: number; y: number; w: number; align: "left" | "center"; ink: "light" | "dark"; logo: { x: number; y: number; h: number }; footer: { x: number; y: number; align: "left" | "center" } };

export function cardText(theme: CardTheme, layout: CardLayout): CardText {
  if (theme === "corporate") {
    if (layout === "tunggal") return { x: 110, y: 262, w: 600, align: "left", ink: "light", logo: { x: 110, y: 81, h: 90 }, footer: { x: 110, y: 1000, align: "left" } };
    if (layout === "tengah") return { x: 110, y: 262, w: 900, align: "left", ink: "light", logo: { x: 110, y: 81, h: 90 }, footer: { x: 110, y: 1000, align: "left" } };
    return { x: 110, y: 262, w: 580, align: "left", ink: "dark", logo: { x: 110, y: 81, h: 90 }, footer: { x: 110, y: 1000, align: "left" } };
  }
  if (layout === "tunggal") return { x: 1212, y: 250, w: 620, align: "left", ink: "dark", logo: { x: 1212, y: 100, h: 90 }, footer: { x: 1212, y: 1000, align: "left" } };
  if (layout === "tengah") return { x: 360, y: 150, w: 1200, align: "center", ink: "dark", logo: { x: 960 - 38, y: 60, h: 80 }, footer: { x: 960, y: 1010, align: "center" } };
  return { x: 120, y: 228, w: 620, align: "left", ink: "dark", logo: { x: 120, y: 81, h: 93 }, footer: { x: 120, y: 1000, align: "left" } };
}

/** What a card says. */
export type CardKind = "sambutan" | "terima-kasih";
/**
 * The words of a card, in the order they stand (10 Dec 2026, the owner's ask, same as the classic sign):
 * the eyebrow, the guest's name (largest), the company (the line under the name), the message, then
 * the small "Office Visit · Werkudara Group" and, on the thanks only, the date. The welcome shows no hours or place.
 */
export type CardCopy = { eyebrow: string; title: string; company: string; message: string; sub: string; date: string };
export const CARD_WELCOME_MESSAGE = "Selamat datang di Werkudara.";
export function cardCopy(kind: CardKind, p: { name: string; company: string; message: string; date: string }): CardCopy {
  const welcome = kind === "sambutan";
  return { eyebrow: welcome ? "Welcome" : "Thank You", title: p.name, company: p.company.trim(), message: p.message.trim() || (welcome ? CARD_WELCOME_MESSAGE : ""), sub: CARD_SUBTITLE, date: welcome ? "" : p.date };
}
/**
 * A welcome of the TV board as a signage card's words. A welcome's `note` is the line under the
 * name (the company); a thanks carries that line in `company` and its message in `note`.
 */
export const boardCardCopy = (welcome: { name: string; note: string; company?: string; thanks?: boolean; date?: string }): CardCopy => welcome.thanks
  ? cardCopy("terima-kasih", { name: welcome.name, company: welcome.company ?? "", message: welcome.note, date: welcome.date ?? "" })
  : cardCopy("sambutan", { name: welcome.name, company: welcome.note, message: "", date: "" });

/** What the TV is told to draw a welcome or thanks with: the card, its layout and its photos. */
export type TvCard = { theme: CardTheme; layout: CardLayout; photos: TvPhoto[] };

/** Name and message are set smaller as they get longer, never cut: the factor of the base size. */
export const TITLE_SCALES = [1, 0.8, 0.62] as const;
export const MESSAGE_SCALES = [1, 0.88, 0.76] as const;
export const titleScale = (name: string) => name.length <= 30 ? TITLE_SCALES[0] : name.length <= 44 ? TITLE_SCALES[1] : TITLE_SCALES[2];
export const messageScale = (message: string) => message.length <= 120 ? MESSAGE_SCALES[0] : message.length <= 175 ? MESSAGE_SCALES[1] : MESSAGE_SCALES[2];
export const COMPANY_SCALES = [1, 0.86, 0.72] as const;
export const companyScale = (company: string) => company.length <= 36 ? COMPANY_SCALES[0] : company.length <= 60 ? COMPANY_SCALES[1] : COMPANY_SCALES[2];
