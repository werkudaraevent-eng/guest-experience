import { describe, expect, it } from "vitest";
import { birthdayName, birthdayWish, TV_BIRTHDAY_NAME, TV_BIRTHDAY_WISH_SIZES } from "./tv-birthday";
import { textWidth } from "./tv-birthday-widths";
import { TV_BIRTHDAY_WISH } from "./tv";

const words = (text: string) => text.trim().split(/\s+/);
const NAMES = [
  "Budi", "Contoh Satu Dua", "Bapak Ryo Panintama Yuniar Putra", "Maharani Kusumawardhani Prabowo Sastrowardoyo",
  "Raden Mas Haryo Bagus Pramudya Wardhana Kusuma Atmaja Hadiningrat Surakarta",
  "Dr. Ir. H. Muhammad Abdurrahman Wahid Prasetyo Nugroho Hadikusumo, S.T., M.Sc., Ph.D., CPA",
  "Pneumonoultramicroscopicsilicovolcanoconiosis Supercalifragilisticexpialidocious",
];

describe("the width of text in the card's faces", () => {
  it("is what the browser measured, letter by letter: an m is far wider than an i", () => {
    expect(textWidth("m", "name-board")).toBeGreaterThan(textWidth("i", "name-board") * 2.5);
    // Measured in Chrome (canvas, 100 px) as a whole, with the kerning: 13.62 and 12.78 em in Playfair Display ExtraBold. The letters added up are never narrower, and within a few per cent.
    for (const [text, whole] of [["Raden Mas Kusumawardhani", 13.62], ["Prasetyaningrum Wibisono", 12.78]] as const) {
      expect(textWidth(text, "name-board")).toBeGreaterThanOrEqual(whole);
      expect(textWidth(text, "name-board")).toBeLessThan(whole * 1.05);
    }
  });

  it("counts a letter it has no measure for as the widest one, and an old TV's Georgia as wider", () => {
    expect(textWidth("é", "name-board")).toBe(textWidth("M", "name-board"));
    expect(textWidth("Wibisono", "name-lite")).toBeGreaterThan(textWidth("Wibisono", "name-board"));
    expect(textWidth("abc", "name-board", -0.02)).toBeCloseTo(textWidth("abc", "name-board") - 0.06, 5);
  });
});

describe("the birthday card's name", () => {
  it("is set large when it is short, on as few lines as it takes", () => {
    expect(birthdayName("Budi")).toEqual({ key: "besar", lines: ["Budi"], wrap: false });
    const set = birthdayName("Contoh Satu Dua");
    expect(set.key).toBe("besar");
    expect(set.lines.length).toBeLessThanOrEqual(2);
  });

  it("keeps every word, in order, whatever the size", () => {
    for (const name of NAMES) {
      for (const mode of ["board", "lite"] as const) {
        const set = birthdayName(name, mode);
        expect(words(set.lines.join(" "))).toEqual(words(name));
        expect(set.lines.every(line => line.trim().length > 0)).toBe(true);
      }
    }
  });

  it("is set smaller the longer it is, never larger", () => {
    const order = TV_BIRTHDAY_NAME.map(step => step.key);
    let last = 0;
    for (const name of ["Budi Santoso", "Budi Santoso Wijaya Kusuma", NAMES[3], NAMES[4], NAMES[5]]) {
      const at = order.indexOf(birthdayName(name).key);
      expect(at).toBeGreaterThanOrEqual(last);
      last = at;
    }
  });

  it("has no more lines than its size allows, or else is wrapped by the screen on one line, never cut", () => {
    for (const name of NAMES) {
      const set = birthdayName(name);
      const step = TV_BIRTHDAY_NAME.find(one => one.key === set.key)!;
      if (set.wrap) { expect(set.key).toBe("micro"); expect(set.lines).toEqual([name.trim()]); }
      else expect(set.lines.length).toBeLessThanOrEqual(step.lines);
    }
  });

  it("is wider on old TVs (Georgia), so it never needs less care than on the board", () => {
    const order = TV_BIRTHDAY_NAME.map(step => step.key);
    for (const name of NAMES) expect(order.indexOf(birthdayName(name, "lite").key)).toBeGreaterThanOrEqual(order.indexOf(birthdayName(name, "board").key));
  });

  it("does not leave a word alone under the first line when two can stand there", () => {
    const set = birthdayName("Bapak Ryo Panintama Yuniar Putra Wijaya");
    expect(set.lines.slice(1).every(line => words(line).length >= 2)).toBe(true);
  });
});

describe("the birthday card's wish", () => {
  it("keeps the usual wish at the largest size", () => {
    expect(birthdayWish("Pak Contoh", TV_BIRTHDAY_WISH).index).toBe(0);
  });

  it("is set smaller as it grows, down to the smallest, never above the largest", () => {
    const sizes = TV_BIRTHDAY_WISH_SIZES.board;
    let last = 0;
    for (const length of [60, 167, 260, 400, 600]) {
      const set = birthdayWish("Pak Contoh", Array.from({ length: Math.ceil(length / 6) }, () => "bahagia").join(" ").slice(0, length));
      expect(set.index).toBeGreaterThanOrEqual(last);
      expect(sizes[set.index]).toBe(set.size);
      last = set.index;
    }
    expect(last).toBeGreaterThan(0);
  });

  it("takes a long \"Happy Birthday\" line into account", () => {
    const short = birthdayWish("Pak", TV_BIRTHDAY_WISH);
    const long = birthdayWish("Bapak Ryo Panintama Yuniar Putra Wijaya Kusuma Atmaja Hadiningrat Surakarta", TV_BIRTHDAY_WISH);
    expect(long.index).toBeGreaterThanOrEqual(short.index);
  });

  it("counts a line for every line break", () => {
    const flat = birthdayWish("Pak Contoh", "satu dua tiga empat lima enam tujuh delapan");
    const broken = birthdayWish("Pak Contoh", "satu\ndua\ntiga\nempat\nlima\nenam\ntujuh\ndelapan");
    expect(broken.index).toBeGreaterThan(flat.index);
  });

  it("is set smaller on old TVs", () => {
    expect(TV_BIRTHDAY_WISH_SIZES.lite[0]).toBeLessThan(TV_BIRTHDAY_WISH_SIZES.board[0]);
  });
});
