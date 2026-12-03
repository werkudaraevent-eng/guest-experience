import { textWidth, type BirthdayFace } from "./tv-birthday-widths";
import { breakName } from "./tv-sign";

/*
 * How the name and the wish are set on the birthday card (3 Dec 2026, from the office's feedback on
 * the signage: "Desain perlu diperbaiki"). Before, a long name was cut after two lines and the wish
 * after five (and the fifth ran over the card's foot); now neither is ever cut: the name is broken
 * where the words allow and set smaller as it grows, the wish is set smaller until all of it fits
 * between the "Happy Birthday" line and the card's foot. Pure: the board and the board for old TVs
 * both read this. Sizes are in hundredths of the card's height (cqh).
 */

export type BirthdayNameKey = "besar" | "sedang" | "kecil" | "mini" | "micro";
export type BirthdayMode = "board" | "lite";

/** The name's sizes and how many lines each may take: about 11 cqh of the card's height above the date's line, whatever the size. */
export const TV_BIRTHDAY_NAME: readonly { key: BirthdayNameKey; size: number; lines: number }[] = [
  { key: "besar", size: 6, lines: 2 },
  { key: "sedang", size: 4.9, lines: 2 },
  { key: "kecil", size: 3.9, lines: 3 },
  { key: "mini", size: 3, lines: 4 },
  { key: "micro", size: 2.4, lines: 6 },
];
/** The name's room is 44 % of the card's width (21 % to 65 %, short of the date at 66 %): the card is 1131 wide and 1600 high. */
const NAME_ROOM = 44 * (1131 / 1600);
/** The wish's room is 57 % of the card's width. */
const WISH_ROOM = 57 * (1131 / 1600);
/** The wish may take from the "Happy Birthday" line (81.4 % of the height) to just short of the foot's line (96.3 %). */
const WISH_HEIGHT = 14.2;
/** The wish's sizes, largest first: the board's (Cormorant Garamond) and the old TVs' (Georgia, wider, so smaller). */
export const TV_BIRTHDAY_WISH_SIZES: Record<BirthdayMode, readonly number[]> = {
  board: [2.1, 1.9, 1.7, 1.5, 1.3, 1.15, 1],
  lite: [1.8, 1.6, 1.45, 1.3, 1.15, 1],
};
/** The "Happy Birthday" line against the wish's size. */
export const TV_BIRTHDAY_CALL_RATIO: Record<BirthdayMode, number> = { board: 0.929, lite: 1.083 };

/** A name's line in the em: the letters of Playfair Display ExtraBold (Georgia Bold on an old TV), each tracked minus 0.02 em. */
const nameWidth = (mode: BirthdayMode) => (line: string) => textWidth(line, mode === "lite" ? "name-lite" : "name-board", -0.02);

/** The name's lines and size: the largest that fits; when none does, its words in the smallest on one line which the screen wraps (never cut). */
export function birthdayName(name: string, mode: BirthdayMode = "board"): { key: BirthdayNameKey; lines: string[]; wrap: boolean } {
  const measure = nameWidth(mode);
  for (const step of TV_BIRTHDAY_NAME) {
    const cap = (NAME_ROOM * 0.97) / step.size;
    for (let count = 1; count <= step.lines; count += 1) {
      // Two words under each other first (a word is not left alone below), then any.
      for (const each of [2, 1]) {
        const lines = breakName(name, count, cap, { measure, each });
        if (lines) return { key: step.key, lines, wrap: false };
      }
    }
  }
  return { key: "micro", lines: [name.trim()], wrap: true };
}

/**
 * The lines `text` takes when a line holds `room` em of `face`: the words packed in order as the
 * screen does, a word wider than a line broken by letter, and a line break (the wish's own) a line.
 */
function linesOf(text: string, face: BirthdayFace, room: number): number {
  const space = textWidth(" ", face);
  let lines = 0;
  for (const paragraph of text.split("\n")) {
    const parts = paragraph.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) { lines += 1; continue; }
    let used = 0, taken = 1;
    for (const part of parts) {
      const width = textWidth(part, face);
      if (width > room) {
        // Moved to a line of its own, then broken by letter: the rest of the last line is what is left.
        if (used > 0) taken += 1;
        const whole = Math.ceil(width / room);
        taken += whole - 1;
        used = width - (whole - 1) * room;
      } else if (used === 0) used = width;
      else if (used + space + width <= room) used += space + width;
      else { taken += 1; used = width; }
    }
    lines += taken;
  }
  return lines;
}

/** The wish's size (hundredths of the card's height): the largest whose "Happy Birthday …" and wish both fit between the line and the foot. The smallest when none does. */
export function birthdayWish(call: string, wish: string, mode: BirthdayMode = "board"): { size: number; index: number } {
  const sizes = TV_BIRTHDAY_WISH_SIZES[mode];
  const face: BirthdayFace = mode === "lite" ? "wish-lite" : "wish-board";
  const heading = `Happy Birthday ${call}`.trim();
  for (let index = 0; index < sizes.length; index += 1) {
    const size = sizes[index];
    const head = size * TV_BIRTHDAY_CALL_RATIO[mode];
    // A line holds the room less a little, for what a screen's rounding takes.
    const headLines = linesOf(heading, face, (WISH_ROOM * 0.97) / head);
    const bodyLines = linesOf(wish, face, (WISH_ROOM * 0.97) / size);
    if (headLines * head * 1.25 + 0.4 + bodyLines * size * 1.22 <= WISH_HEIGHT) return { size, index };
  }
  return { size: sizes[sizes.length - 1], index: sizes.length - 1 };
}
