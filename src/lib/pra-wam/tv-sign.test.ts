import { describe, expect, it } from "vitest";
import { breakName, clampScale, clampShift, fitName, noteSize, signLayout, signSettings, signShift, TV_SIGN, TV_SIGN_NOTE_MOST, welcomeLayout, welcomeWidth } from "./tv-sign";

describe("breaking a name", () => {
  it("never leaves one word alone on a line after the first: 'Bapak Ryo Panintama / Yuniar Putra'", () => {
    expect(breakName("Bapak Ryo Panintama Yuniar Putra", 2, 24)).toEqual(["Bapak Ryo Panintama", "Yuniar Putra"]);
    expect(breakName("Bapak Ryo Panintama Yuniar Putra", 2, 24)?.every((line, index) => index === 0 || line.includes(" "))).toBe(true);
  });

  it("makes the lines as even as it can, and needs three words to make two lines", () => {
    expect(breakName("Maria Magdalena Anastasia Dwiputri", 2, 24)).toEqual(["Maria Magdalena", "Anastasia Dwiputri"]);
    expect(breakName("Siti Nurhaliza Rahman", 2, 24)).toEqual(["Siti", "Nurhaliza Rahman"]);
    // Two words cannot be two lines without one alone.
    expect(breakName("Kusumawardhani Prasetyaningrum", 2, 24)).toBeNull();
  });

  it("holds a name on one line when it fits, and refuses lines longer than the cap", () => {
    expect(breakName("Bu Elita Dwi W", 1, 24)).toEqual(["Bu Elita Dwi W"]);
    expect(breakName("Bapak Ryo Panintama Yuniar Putra", 1, 24)).toBeNull();
    expect(breakName("Kusumawardhani Prasetyaningrum Wibisono", 2, 24)).toEqual(["Kusumawardhani", "Prasetyaningrum Wibisono"]);
    expect(breakName("Kusumawardhani Prasetyaningrum Wibisono", 2, 20)).toBeNull();
    expect(breakName("", 1, 24)).toBeNull();
  });

  it("needs two words for each line after the first when it breaks in three", () => {
    expect(breakName("Raden Mas Hadiwidjojo Kusumodiningrat", 3, 40)).toBeNull();
    const three = breakName("Raden Mas Hadiwidjojo Kusumodiningrat Yang Ketiga Dari Solo", 3, 24);
    expect(three).toHaveLength(3);
    expect(three?.every((line, index) => index === 0 || line.includes(" "))).toBe(true);
    expect(three?.join(" ")).toBe("Raden Mas Hadiwidjojo Kusumodiningrat Yang Ketiga Dari Solo");
  });
});

describe("fitting a name to the sizes it may be set in", () => {
  it("takes the largest size that holds it, one line before two", () => {
    expect(fitName("Bu Elita Dwi W", [{ key: "besar", cap: 24, lines: 2 }, { key: "kecil", cap: 40, lines: 3 }])).toEqual({ key: "besar", lines: ["Bu Elita Dwi W"], wrap: false });
    expect(fitName("Bapak Ryo Panintama Yuniar Putra", [{ key: "besar", cap: 24, lines: 2 }])).toEqual({ key: "besar", lines: ["Bapak Ryo Panintama", "Yuniar Putra"], wrap: false });
  });

  it("goes down a size when the lines are too long, and wraps rather than cuts when nothing holds it", () => {
    const steps = [{ key: "besar", cap: 10, lines: 2 }, { key: "kecil", cap: 20, lines: 2 }] as const;
    expect(fitName("Contoh Satu Dua Tiga", steps).key).toBe("kecil");
    expect(fitName("Kusumawardhanikusumawardhanikusumawardhani", steps)).toEqual({ key: "kecil", lines: ["Kusumawardhanikusumawardhanikusumawardhani"], wrap: true });
  });
});

describe("the company on the sign", () => {
  it("is set larger while it is short, and smaller as it needs more lines, and never cut", () => {
    expect(noteSize("BCA Insurance")).toEqual({ key: "besar", lines: 1 });
    expect(noteSize("PT Bank Central Asia Tbk, Divisi Asuransi dan Manajemen Risiko").key).toBe("sedang");
    expect(noteSize("x".repeat(150))).toMatchObject({ key: "kecil", lines: 3 });
    expect(TV_SIGN.note.besar.size).toBeGreaterThan(2);
  });
});

describe("the whole layout of the sign", () => {
  it("sets the example of the feedback in two lines of the large size with the company larger than before", () => {
    const layout = signLayout({ name: "Bapak Ryo Panintama Yuniar Putra", note: "BCA Insurance", facts: false });
    expect(layout).toMatchObject({ name: { key: "besar", lines: ["Bapak Ryo Panintama", "Yuniar Putra"], wrap: false }, note: "besar" });
    // The company was 2 of the sign's hundredths; now 3.4.
    expect(TV_SIGN.note[layout.note].size).toBe(3.4);
  });

  it("keeps a short name on one line in the large size", () => {
    expect(signLayout({ name: "Bu Elita Dwi W", note: "Head of Marketing JALA", facts: false }).name).toEqual({ key: "besar", lines: ["Bu Elita Dwi W"], wrap: false });
  });

  it("goes down a size when the hours and place leave no room under two lines", () => {
    const layout = signLayout({ name: "Bapak Ryo Panintama Yuniar Putra", note: "BCA Insurance", facts: true });
    expect(layout.name.key).not.toBe("besar");
    expect(layout.name.lines.every((line, index) => index === 0 || line.includes(" "))).toBe(true);
  });

  it("sets the company smaller, before anything else, when a long name, a long company and the hours and place do not fit together", () => {
    const layout = signLayout({ name: "Kusumawardhani Prasetyaningrum Wibisono Hadiningrat", note: "PT Bank Central Asia Tbk, Divisi Asuransi dan Manajemen Risiko", facts: true });
    expect(layout).toMatchObject({ note: "kecil", name: { key: "sedang", lines: ["Kusumawardhani Prasetyaningrum", "Wibisono Hadiningrat"], wrap: false } });
  });

  it("never cuts the longest name, and still leaves no single word below", () => {
    const layout = signLayout({ name: "Kusumawardhani Prasetyaningrum Wibisono Hadiningrat", note: "", facts: false });
    expect(layout.name.lines.join(" ")).toBe("Kusumawardhani Prasetyaningrum Wibisono Hadiningrat");
    expect(layout.name.lines.every((line, index) => index === 0 || line.includes(" "))).toBe(true);
    expect(signLayout({ name: "x".repeat(80), note: "", facts: false }).name).toMatchObject({ key: "kecil", wrap: true });
  });
});

describe("the other designs", () => {
  it("break a long name the same way, in their own sizes", () => {
    expect(welcomeLayout("Bapak Ryo Panintama Yuniar Putra")).toEqual({ key: "besar", lines: ["Bapak Ryo Panintama", "Yuniar Putra"], wrap: false });
    expect(welcomeLayout("Contoh Satu").key).toBe("besar");
  });
});

describe("the longest greeting the sign holds", () => {
  it("still fits the sign's middle under the longest names, so it never runs over the picture", () => {
    expect(TV_SIGN_NOTE_MOST).toBe(160);
    for (const name of ["Bu Elita Dwi W", "Bapak Ryo Panintama Yuniar Putra", "Kusumawardhani Prasetyaningrum Wibisono Hadiningrat"]) {
      const layout = signLayout({ name, note: "x".repeat(TV_SIGN_NOTE_MOST).replace(/(.{9})/g, "$1 ").trim(), facts: false });
      expect(layout.name.wrap).toBe(false);
      // The middle's own height, with the 1 the layout allows: the words fit it.
      const lines = layout.name.lines.length;
      const used = lines * TV_SIGN.name[layout.name.key].size * 1.15 + TV_SIGN.gap + Math.ceil(TV_SIGN_NOTE_MOST / TV_SIGN.note[layout.note].cap) * TV_SIGN.note[layout.note].size * 1.3;
      expect(used).toBeLessThanOrEqual(TV_SIGN.height + 1);
    }
  });
});

describe("the other designs on a screen that is not lying down 16:9", () => {
  it("counts the width of a line from the screen's, with its padding off, and never more than a TV lying down has", () => {
    expect([welcomeWidth(177.8), welcomeWidth(133.3), welcomeWidth(100), welcomeWidth(233)]).toEqual([160, 115, 82, 160]);
    expect([welcomeWidth(0), welcomeWidth(NaN), welcomeWidth(30)]).toEqual([160, 160, 40]);
  });

  it("breaks a name for the width it has: fewer letters a line on a screen standing up, and never a word cut", () => {
    const name = "Bapak Ryo Panintama Yuniar Putra";
    expect(welcomeLayout(name)).toMatchObject({ key: "besar" });
    const tall = welcomeLayout(name, 100, welcomeWidth(100));
    expect(tall.key).toBe("kecil");
    expect(tall.lines).toEqual(["Bapak Ryo Panintama", "Yuniar Putra"]);
    expect(tall.lines.every(line => line.length <= Math.floor(43 * welcomeWidth(100) / 160))).toBe(true);
    // An endless word is wrapped by the screen, not cut.
    expect(welcomeLayout("x".repeat(80), 100, welcomeWidth(100))).toMatchObject({ key: "kecil", wrap: true });
  });
});

describe("the admin's own setting", () => {
  it("keeps up-and-down and size inside their ranges, and 0 and 100 when they say nothing", () => {
    expect([clampShift(-40), clampShift(40), clampShift(3.6), clampShift("x"), clampShift(undefined)]).toEqual([-15, 15, 4, 0, 0]);
    expect([clampScale(10), clampScale(500), clampScale(92.4), clampScale(null)]).toEqual([80, 120, 92, 100]);
  });

  it("carries only what is not the layout's own", () => {
    expect(signSettings({})).toEqual({});
    expect(signSettings({ shift: 0, scale: 100 })).toEqual({});
    expect(signSettings({ shift: -6, scale: 110 })).toEqual({ shift: -6, scale: 110 });
    expect(signSettings({ shift: 99 })).toEqual({ shift: 15 });
  });

  it("breaks a name for the size set: a larger size holds fewer letters, so it breaks sooner and never runs past the sign", () => {
    const own = signLayout({ name: "Bu Elita Dwi Wulandari Sari", note: "", facts: false });
    const larger = signLayout({ name: "Bu Elita Dwi Wulandari Sari", note: "", facts: false, scale: 120 });
    expect(own.name.lines).toHaveLength(2);
    expect(larger.name.lines.every(line => line.length <= Math.floor(TV_SIGN.name[larger.name.key].cap / 1.2))).toBe(true);
    const smaller = signLayout({ name: "Bapak Ryo Panintama Yuniar Putra", note: "BCA Insurance", facts: true, scale: 80 });
    expect(smaller.name.key).toBe("besar");
    expect(welcomeLayout("Bapak Ryo Panintama Yuniar Putra", 120).lines.every((line, index) => index === 0 || line.includes(" "))).toBe(true);
  });
});

describe("how far the words may be moved", () => {
  const room = (more: Partial<Parameters<typeof signLayout>[0]> = {}) => signLayout({ name: "Bu Elita Dwi W", note: "", facts: false, ...more }).room;

  it("is what the sign's middle has left over, shared above and below: a short name has room, a full middle has none", () => {
    // One line of the large size alone: 6.4 of the 18.5 high, so a little over 10 hundredths of the sign each way.
    expect(room()).toBe(10);
    // With the company under it, less.
    expect(room({ note: "Head of Marketing JALA" })).toBe(5);
    // Two lines and the company fill the middle.
    expect(signLayout({ name: "Bapak Ryo Panintama Yuniar Putra", note: "BCA Insurance", facts: false }).room).toBe(0);
    // Never more than the setting allows.
    expect(room({ scale: 80 })).toBeLessThanOrEqual(15);
  });

  it("shrinks as the words grow, and grows as they shrink", () => {
    expect(room({ scale: 120 })).toBeLessThan(room());
    expect(room({ scale: 80 })).toBeGreaterThan(room());
  });

  it("holds the setting within the room, so a longer name than the one it was set for never runs over the picture", () => {
    expect([signShift(-15, 10), signShift(15, 10), signShift(-4, 10), signShift(7, 0), signShift(-3, 0)]).toEqual([-10, 10, -4, 0, 0]);
    expect(signShift("x", 10)).toBe(0);
    expect(signShift(99, 20)).toBe(15);
  });
});
