/*
 * How a guest's name and their company are set on the welcome slide (3 Dec 2026, from the office's
 * feedback on the signage): the name in Marcellus (Optima's kin), the company larger, and a name
 * that must break never leaves one word alone on its last line ("Bapak Ryo Panintama / Yuniar
 * Putra", not "… Yuniar / Putra"). A name is never cut: it is broken at the right place, and set
 * smaller when it is long. Pure: the board and the board for old TVs both read this.
 */

/** One way to set a name: how many letters a line holds, how many lines it may have, and its size's name. */
export type NameStep<K extends string = string> = { key: K; cap: number; lines: number };

const words = (name: string) => name.trim().split(/\s+/).filter(Boolean);
/** The lines a person broke by hand with Enter (12 Dec 2026), each tidied; one line when they did not. */
export const handLines = (name: string) => name.split(/\r?\n/).map(line => line.trim().replace(/\s+/g, " ")).filter(Boolean);

/**
 * The name broken into `count` lines, every line within `cap` (letters, or what `measure` says a line
 * is worth); no line after the first has fewer than `each` words (two: a word is never left alone
 * below). The lines are as even as they can be (the longest as short as it can be), the first one
 * longer when it is a tie. Null when it cannot be done.
 */
export function breakName(name: string, count: number, cap: number, options: { measure?: (line: string) => number; each?: number } = {}): string[] | null {
  const measure = options.measure ?? ((line: string) => line.length);
  // Broken by hand: exactly those lines, when they fit; the size is still picked by the caller.
  const given = handLines(name);
  if (given.length > 1) return given.length === count && given.every(line => measure(line) <= cap) ? given : null;
  const each = Math.max(1, options.each ?? 2);
  const parts = words(name);
  if (count < 1 || !parts.length) return null;
  if (count === 1) { const line = parts.join(" "); return measure(line) <= cap ? [line] : null; }
  // The first line needs a word, each one after it `each`.
  if (parts.length < 1 + each * (count - 1)) return null;
  let best: { lines: string[]; longest: number; spread: number } | null = null;
  const walk = (from: number, left: number, lines: string[]) => {
    if (left === 1) {
      if (parts.length - from < each) return;
      const line = parts.slice(from).join(" ");
      if (measure(line) > cap) return;
      const all = [...lines, line];
      const lengths = all.map(measure);
      const longest = Math.max(...lengths), spread = longest - Math.min(...lengths);
      if (!best || longest < best.longest || (longest === best.longest && spread < best.spread)) best = { lines: all, longest, spread };
      return;
    }
    const least = lines.length === 0 ? 1 : each;
    for (let to = from + least; to <= parts.length - each * (left - 1); to += 1) {
      const line = parts.slice(from, to).join(" ");
      if (measure(line) > cap) break;
      walk(to, left - 1, [...lines, line]);
    }
  };
  walk(0, count, []);
  return (best as { lines: string[] } | null)?.lines ?? null;
}

/**
 * The first of `steps` (a size and a number of lines, the largest first) that the name fits. When
 * none does: the name on one line in the smallest size, which the screen may wrap as it must
 * (`wrap`), so it is never cut.
 */
export function fitName<K extends string>(name: string, steps: readonly NameStep<K>[]): { key: K; lines: string[]; wrap: boolean } {
  for (const step of steps) {
    for (let count = 1; count <= step.lines; count += 1) {
      const lines = breakName(name, count, step.cap);
      if (lines) return { key: step.key, lines, wrap: false };
    }
  }
  const given = handLines(name);
  return { key: steps[steps.length - 1].key, lines: given.length > 1 ? given : [name.trim()], wrap: true };
}

/* ---- The admin's own setting (Edit lanjutan) --------------------------------------------------------- */

/*
 * A welcome row may be set by hand (3 Dec 2026): `shift` moves the words up (minus) or down (plus),
 * in hundredths of the sign's height (of the screen's shorter side on the other designs), and `scale`
 * sets the size of the words in per cent of what the layout picks. A name is still broken and fitted
 * for the size set, so a larger size never runs past the sign's middle.
 */
/** The longest a typed guest's greeting (their company, under the name) may be on the sign: three lines of the smallest size under a name in two, which still fit its middle. */
export const TV_SIGN_NOTE_MOST = 160;
export const TV_SIGN_SHIFT = { min: -15, max: 15, step: 1 } as const;
export const TV_SIGN_SCALE = { min: 80, max: 120, step: 5 } as const;
export const clampShift = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.min(TV_SIGN_SHIFT.max, Math.max(TV_SIGN_SHIFT.min, Math.round(value))) : 0);
export const clampScale = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.min(TV_SIGN_SCALE.max, Math.max(TV_SIGN_SCALE.min, Math.round(value))) : 100);
/** The settings a row carries, in the shape the board takes: none when they are the layout's own (0 and 100). */
export const signSettings = (input: { shift?: unknown; scale?: unknown }) => {
  const shift = clampShift(input.shift), scale = clampScale(input.scale);
  return { ...(shift !== 0 ? { shift } : {}), ...(scale !== 100 ? { scale } : {}) };
};

/* ---- The Werkudara sign ---------------------------------------------------------------------------- */

export type SignSize = "besar" | "sedang" | "kecil";
/*
 * The sign's empty middle is 76 % of its width and about 18.5 % of its width tall (44 % to 77 % of a
 * 16:9 picture). Sizes are in hundredths of the sign's width (cqw); a line holds about as many letters
 * as the width divided by the size and a letter's width (0.55 of it for Marcellus).
 */
export const TV_SIGN = {
  height: 18.5,
  /** The sign's whole height in hundredths of its width (16:9); one unit of the up/down setting is a hundredth of it. */
  frame: 56.25,
  name: { besar: { size: 5.6, cap: 24 }, sedang: { size: 4.4, cap: 31 }, kecil: { size: 3.4, cap: 40 } },
  note: { besar: { size: 3.4, cap: 43 }, sedang: { size: 2.8, cap: 52 }, kecil: { size: 2.2, cap: 66 } },
  gap: 1.6, facts: 1.6 + 2.4 * 1.35,
} as const;
const SIGN_SIZES: readonly SignSize[] = ["besar", "sedang", "kecil"];
const NAME_STEPS: { key: SignSize; lines: number }[] = [{ key: "besar", lines: 2 }, { key: "sedang", lines: 2 }, { key: "kecil", lines: 3 }];

/** The company's size: larger while it is short (one line), smaller as it needs more lines. */
export function noteSize(note: string): { key: SignSize; lines: number } {
  const length = note.trim().length;
  const key: SignSize = length <= TV_SIGN.note.besar.cap ? "besar" : length <= TV_SIGN.note.sedang.cap * 2 ? "sedang" : "kecil";
  return { key, lines: Math.max(1, Math.ceil(length / TV_SIGN.note[key].cap)) };
}

/**
 * What the sign says and how: the name's lines and size, the company's size, and `room`, how far the
 * words may be moved up or down (in the up/down setting's own units) before they would run over the
 * picture. The name takes the largest size whose lines, with the company and the hours and place
 * under it, fit the sign's middle; the company keeps its own size until nothing else leaves room.
 */
export function signLayout(input: { name: string; note: string; facts: boolean; scale?: number }): { name: { key: SignSize; lines: string[]; wrap: boolean }; note: SignSize; room: number } {
  // A larger size holds fewer letters a line and takes more height; a smaller one the opposite.
  const k = clampScale(input.scale) / 100;
  const cap = (value: number) => Math.max(8, Math.floor(value / k));
  const noteCap = (key: SignSize) => cap(TV_SIGN.note[key].cap);
  const length = input.note.trim().length;
  const own: SignSize = length === 0 || length <= noteCap("besar") ? "besar" : length <= noteCap("sedang") * 2 ? "sedang" : "kecil";
  const noteLinesOf = (key: SignSize) => (length ? Math.max(1, Math.ceil(length / noteCap(key))) : 0);
  const underOf = (key: SignSize) => (noteLinesOf(key) ? TV_SIGN.gap + noteLinesOf(key) * TV_SIGN.note[key].size * k * 1.3 : 0) + (input.facts ? TV_SIGN.facts * k : 0);
  const heightOf = (key: SignSize, lines: number, note: SignSize) => lines * TV_SIGN.name[key].size * k * 1.15 + underOf(note);
  // The words are centred in the sign's middle: what is left over is shared, above and below.
  const roomOf = (height: number) => Math.max(0, Math.min(TV_SIGN_SHIFT.max, Math.floor((TV_SIGN.height - height) / 2 / (TV_SIGN.frame / 100))));
  // Each company size from its own downwards; for each, each name size, one line before two before three.
  for (const note of SIGN_SIZES.slice(SIGN_SIZES.indexOf(own))) {
    for (const step of NAME_STEPS) {
      for (let count = 1; count <= step.lines; count += 1) {
        const lines = breakName(input.name, count, cap(TV_SIGN.name[step.key].cap));
        if (lines && heightOf(step.key, lines.length, note) <= TV_SIGN.height + 1) return { name: { key: step.key, lines, wrap: false }, note, room: roomOf(heightOf(step.key, lines.length, note)) };
      }
    }
  }
  // Nothing fits the height: the smallest size that fits the width, however many lines it takes.
  const smallest = fitName(input.name, [{ key: "kecil" as SignSize, cap: cap(TV_SIGN.name.kecil.cap), lines: 4 }]);
  return { name: smallest, note: "kecil", room: 0 };
}

/** Where the words stand: the setting held within the room the sign leaves them (never over the picture), so a name of another length never runs over it either. */
export const signShift = (shift: unknown, room: number) => Math.max(-room, Math.min(room, clampShift(shift))) || 0;

/* ---- The other designs ("foto", "polos") ------------------------------------------------------------ */

export type WelcomeSize = "besar" | "sedang" | "kecil";
/** The name's sizes there, in the board's units (u): the line holds about 160 u over the letter's width. */
export const TV_WELCOME_NAME = { besar: { size: 11, cap: 26 }, sedang: { size: 8.5, cap: 33 }, kecil: { size: 6.5, cap: 43 } } as const;
/** A line's width on the other designs in the board's units when the screen is lying down 16:9: the screen's width less its padding. The caps above are for it. */
export const TV_WELCOME_WIDTH = 160;
/** The width of a line on a screen `width` units wide (see tvScreen): its padding taken off, and never more than a TV lying down has. */
export const welcomeWidth = (width: number) => (Number.isFinite(width) && width > 0 ? Math.max(40, Math.min(TV_WELCOME_WIDTH, Math.round(width - 18))) : TV_WELCOME_WIDTH);
export const welcomeLayout = (name: string, scale = 100, width = TV_WELCOME_WIDTH) => {
  const k = clampScale(scale) / 100;
  // A narrower screen (one standing up, or 4:3) holds fewer letters a line.
  const narrow = Math.min(1, Math.max(0.25, width / TV_WELCOME_WIDTH));
  const cap = (value: number) => Math.max(8, Math.floor(value * narrow / k));
  return fitName<WelcomeSize>(name, [{ key: "besar", cap: cap(TV_WELCOME_NAME.besar.cap), lines: 2 }, { key: "sedang", cap: cap(TV_WELCOME_NAME.sedang.cap), lines: 2 }, { key: "kecil", cap: cap(TV_WELCOME_NAME.kecil.cap), lines: 3 }]);
};
