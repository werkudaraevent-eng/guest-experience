import { describe, expect, it } from "vitest";
import { captureStamp, entryTime, photoFileName, safeLabel, sequenceWidth, zipFileName } from "./names";
import { DOWNLOAD_RULES, itemBytes, orderItems, planParts, sizeUnits, SIZE_HINT, type DownloadItem } from "./parts";

/*
 * What a saved photo and ZIP are called, and how many photos make a ZIP part (keputusan 46): names carry the WIB capture time so a file
 * manager sorts by time; 40 photos or about 100 MB end a part; the numbering runs on across parts.
 */

const item = (n: number, over: Partial<DownloadItem> = {}): DownloadItem => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  takenAt: new Date(Date.UTC(2027, 0, 5, 1, 0, 0) + n * 60_000).toISOString(),
  url: `/f/${n}`, bytes: null, kind: "momen", ...over,
});

describe("the capture time of a name", () => {
  it("is the WIB clock, whatever zone the instant is written in", () => {
    expect(captureStamp("2027-01-06T03:02:15.000Z")).toMatchObject({ date: "20270106", time: "100215", exif: { text: "2027:01:06 10:02:15", offset: "+07:00" } });
    expect(captureStamp("2027-01-06T10:02:15+07:00")?.time).toBe("100215");
    expect(captureStamp("2027-01-05T20:30:00-05:00")).toMatchObject({ date: "20270106", time: "083000" });
  });

  it("is nothing for what is not a believable time", () => {
    for (const bad of [null, undefined, "", "yesterday", "0001-01-01T00:00:00Z", "2300-01-01T00:00:00Z", Number.NaN]) expect(captureStamp(bad as never)).toBeNull();
  });
});

describe("a photo's file name", () => {
  it("sorts by time: wam-2026_YYYYMMDD-HHMMSS.jpg, with no spaces", () => {
    expect(photoFileName("2027-01-06T03:02:15Z")).toBe("wam-2026_20270106-100215.jpg");
    const names = ["2027-01-06T09:00:00Z", "2027-01-05T23:59:59Z", "2027-01-06T03:02:15Z"].map(time => photoFileName(time)).sort();
    expect(names).toEqual(["wam-2026_20270106-065959.jpg", "wam-2026_20270106-100215.jpg", "wam-2026_20270106-160000.jpg"]);
  });

  it("carries a running number inside a ZIP, as wide as the download needs (three at least)", () => {
    expect(photoFileName("2027-01-06T03:02:15Z", { seq: 7, total: 247 })).toBe("wam-2026_20270106-100215_007.jpg");
    expect(photoFileName("2027-01-06T03:02:15Z", { seq: 7, total: 12000 })).toBe("wam-2026_20270106-100215_00007.jpg");
    expect(sequenceWidth(0)).toBe(3);
    expect(sequenceWidth(999)).toBe(3);
    expect(sequenceWidth(1000)).toBe(4);
  });

  it("falls back to a short id when the time is unusable, still plain characters", () => {
    expect(photoFileName("nonsense", { fallback: "33333333-3333-4333-8333-333333333333" })).toBe("wam-2026_33333333.jpg");
    expect(photoFileName(null, { seq: 2, total: 5 })).toBe("wam-2026_foto_002.jpg");
  });
});

describe("a ZIP's file name", () => {
  it("says which part it is: WAM-2026_<Album>_bagian-2-dari-7.zip, and has no part when it is the only one", () => {
    expect(zipFileName("Fotoku", 2, 7)).toBe("WAM-2026_Fotoku_bagian-2-dari-7.zip");
    expect(zipFileName("Fotoku", 1, 1)).toBe("WAM-2026_Fotoku.zip");
  });

  it("keeps an album's title to safe characters (no accents, ampersands, slashes or spaces)", () => {
    expect(safeLabel("Gala Dinner & Awarding · Rina Lensa")).toBe("Gala-Dinner-Awarding-Rina-Lensa");
    expect(safeLabel("Tér/ima kasih: Pâtisserie")).toBe("Ter-ima-kasih-Patisserie");
    expect(safeLabel("   ")).toBe("Foto");
    expect(safeLabel("x".repeat(100)).length).toBe(40);
    expect(zipFileName("Rapat / Pagi 2027", 3, 4)).toBe("WAM-2026_Rapat-Pagi-2027_bagian-3-dari-4.zip");
  });

  it("gives an entry the photo's capture time as its modification time", () => {
    expect(entryTime("2027-01-06T03:02:15Z").toISOString()).toBe("2027-01-06T03:02:15.000Z");
    expect(Math.abs(entryTime("???").getTime() - Date.now())).toBeLessThan(5000);
  });
});

describe("the order of a download", () => {
  it("is oldest first, ties by id, a photo once", () => {
    const same = "2027-01-05T01:00:00.000Z";
    const list = [item(3), item(1, { takenAt: same, id: "b" }), item(2, { takenAt: same, id: "a" }), item(3)];
    expect(orderItems(list).map(entry => entry.id)).toEqual(["a", "b", item(3).id]);
  });

  it("puts a photo with no usable time last instead of dropping it", () => {
    expect(orderItems([item(2, { takenAt: "?" }), item(1)]).map(entry => entry.id)).toEqual([item(1).id, item(2).id]);
  });
});

describe("the parts of a download", () => {
  it("makes 247 photos 7 parts: 40 each and 7 in the last", () => {
    const plan = planParts(Array.from({ length: 247 }, (_, index) => item(index)));
    expect(plan.parts).toHaveLength(7);
    expect(plan.parts.map(part => part.items.length)).toEqual([40, 40, 40, 40, 40, 40, 7]);
    expect(plan.parts.map(part => part.index)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(plan.items).toHaveLength(247);
  });

  it("numbers the photos on from part to part, so the names sort across the parts", () => {
    const plan = planParts(Array.from({ length: 85 }, (_, index) => item(index)));
    expect(plan.parts.map(part => part.firstSeq)).toEqual([1, 41, 81]);
  });

  it("has one part for up to 40 photos and none for nothing", () => {
    expect(planParts(Array.from({ length: 40 }, (_, index) => item(index))).parts).toHaveLength(1);
    expect(planParts(Array.from({ length: 41 }, (_, index) => item(index))).parts).toHaveLength(2);
    expect(planParts([]).parts).toEqual([]);
  });

  it("also ends a part at about 100 MB: 30 photographer photos of 4 MB are two parts of 25 and 5", () => {
    const heavy = Array.from({ length: 30 }, (_, index) => item(index, { bytes: 4 * 1024 * 1024, kind: "fotografer" }));
    const plan = planParts(heavy);
    expect(plan.parts.map(part => part.items.length)).toEqual([25, 5]);
    expect(plan.parts[0].bytes).toBeLessThanOrEqual(DOWNLOAD_RULES.bytesPerPart);
  });

  it("gives a photo bigger than a whole part its own part, never an empty one", () => {
    const plan = planParts([item(1, { bytes: 150 * 1024 * 1024 }), item(2), item(3)]);
    expect(plan.parts.map(part => part.items.length)).toEqual([1, 2]);
  });

  it("guesses a size where none is known (Momen 600 KB, a photographer's 2 MB) and trusts one that is", () => {
    expect(itemBytes(item(1))).toBe(SIZE_HINT.momen);
    expect(itemBytes(item(1, { kind: "fotografer" }))).toBe(SIZE_HINT.fotografer);
    expect(itemBytes(item(1, { bytes: 1234 }))).toBe(1234);
  });

  it("reads sizes in KB, MB, GB, rounded for people", () => {
    expect(sizeUnits(300 * 1024)).toEqual({ value: 300, unit: "KB" });
    expect(sizeUnits(18.4 * 1024 ** 2)).toEqual({ value: 18, unit: "MB" });
    expect(sizeUnits(247 * 1.4 * 1024 ** 2)).toEqual({ value: 350, unit: "MB" });
    expect(sizeUnits(1.46 * 1024 ** 3)).toEqual({ value: 1.5, unit: "GB" });
  });
});
