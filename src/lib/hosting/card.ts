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
export const BIRTHDAY_SLOTS: Record<BirthdayLayout, Slot> = {
  klasik: slot(150, 150, 680, 760),
  simetris: slot(640, 160, 640, 720),
  editorial: slot(1190, 130, 640, 800),
};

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
export type CardCopy = { eyebrow: string; title: string; sub: string; date: string; message: string };
export function cardCopy(kind: CardKind, p: { name: string; message: string; date: string }): CardCopy {
  const welcome = kind === "sambutan";
  return { eyebrow: welcome ? "Welcome" : "Thank You", title: p.name, sub: CARD_SUBTITLE, date: p.date, message: p.message.trim() || (welcome ? "Selamat datang di Werkudara." : "") };
}

/** What the TV is told to draw a welcome or thanks with: the card, its layout and its photos. */
export type TvCard = { theme: CardTheme; layout: CardLayout; photos: TvPhoto[] };

/** Name and message are set smaller as they get longer, never cut: the factor of the base size. */
export const titleScale = (name: string) => name.length <= 30 ? 1 : name.length <= 44 ? 0.8 : 0.62;
export const messageScale = (message: string) => message.length <= 120 ? 1 : message.length <= 175 ? 0.88 : 0.76;
