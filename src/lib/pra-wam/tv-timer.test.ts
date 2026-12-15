import { describe, expect, it } from "vitest";
import { itemLabel, playlistOf, TV_DEFAULT_SETTINGS, tvItemCreateSchema, tvItemPatchSchema, type TvFeed, type TvPlayItem } from "./tv";
import { timerClock, timerExpired, timerParts, timerUnits, timerWhen, timerWords, tvTimerCorner, TV_TIMER_GRACE_MS } from "./tv-timer";

const AT = "2026-12-16T14:00:00+07:00";
const at = Date.parse(AT);
const second = 1000, minute = 60 * second, hour = 60 * minute, day = 24 * hour;

describe("the time left", () => {
  it("counts days, hours, minutes and seconds to the target", () => {
    expect(timerParts(AT, at - (2 * day + 3 * hour + 4 * minute + 5 * second))).toEqual({ days: 2, hours: 3, minutes: 4, seconds: 5, done: false });
    expect(timerParts(AT, at - 90 * second)).toEqual({ days: 0, hours: 0, minutes: 1, seconds: 30, done: false });
  });
  it("rounds up to the second, so the last fraction of a second still reads 1", () => {
    expect(timerParts(AT, at - 200)).toMatchObject({ seconds: 1, done: false });
  });
  it("is done at the target and after it, never negative", () => {
    expect(timerParts(AT, at)).toMatchObject({ minutes: 0, seconds: 0, done: true });
    expect(timerParts(AT, at + 5 * minute)).toMatchObject({ hours: 0, minutes: 0, seconds: 0, done: true });
  });
  it("treats a target that cannot be read as done", () => {
    expect(timerParts("bukan tanggal", at).done).toBe(true);
    expect(timerExpired("", at)).toBe(true);
  });
});

describe("when a countdown is gone", () => {
  it("stays on screen for ten minutes past its time, then leaves", () => {
    expect(timerExpired(AT, at - hour)).toBe(false);
    expect(timerExpired(AT, at + TV_TIMER_GRACE_MS - 1)).toBe(false);
    expect(timerExpired(AT, at + TV_TIMER_GRACE_MS)).toBe(true);
  });
});

describe("how the time left is written", () => {
  it("draws the big units, with days and hours only while they are there", () => {
    expect(timerUnits(timerParts(AT, at - (2 * day + 3 * hour + 4 * minute + 5 * second)))).toEqual([
      { value: "2", unit: "hari" }, { value: "03", unit: "jam" }, { value: "04", unit: "menit" }, { value: "05", unit: "detik" },
    ]);
    expect(timerUnits(timerParts(AT, at - (3 * hour + 9 * minute)))).toEqual([{ value: "03", unit: "jam" }, { value: "09", unit: "menit" }, { value: "00", unit: "detik" }]);
    expect(timerUnits(timerParts(AT, at - (9 * minute + 7 * second)))).toEqual([{ value: "09", unit: "menit" }, { value: "07", unit: "detik" }]);
  });
  it("writes the small box's clock the shortest way that still fits", () => {
    expect(timerClock(timerParts(AT, at - (9 * minute + 7 * second)))).toBe("09:07");
    expect(timerClock(timerParts(AT, at - (1 * hour + 5 * minute + 9 * second)))).toBe("1:05:09");
    expect(timerClock(timerParts(AT, at - (2 * day + 3 * hour + 15 * minute)))).toBe("2 hari 03:15");
    expect(timerClock(timerParts(AT, at))).toBe("Waktunya");
  });
  it("says it in words for a page that cannot tick", () => {
    expect(timerWords(timerParts(AT, at - (2 * day + 3 * hour)))).toBe("2 hari 3 jam lagi");
    expect(timerWords(timerParts(AT, at - (1 * hour + 20 * minute)))).toBe("1 jam 20 menit lagi");
    expect(timerWords(timerParts(AT, at - 14 * minute))).toBe("14 menit lagi");
    expect(timerWords(timerParts(AT, at - 30 * second))).toBe("30 detik lagi");
    expect(timerWords(timerParts(AT, at))).toBe("Waktunya tiba");
  });
  it("names the day and the hour in WIB", () => {
    expect(timerWhen(AT)).toBe("Rabu, 16 Desember · 14.00 WIB");
    expect(timerWhen("bukan tanggal")).toBe("");
  });
  it("falls back to the left corner for anything but the two bottom corners", () => {
    expect(tvTimerCorner("kanan-bawah")).toBe("kanan-bawah");
    expect(tvTimerCorner("kanan-atas")).toBe("kiri-bawah");
    expect(tvTimerCorner(undefined)).toBe("kiri-bawah");
  });
});

describe("a countdown in the playlist", () => {
  const feed = (playlist: TvPlayItem[]): Pick<TvFeed, "playlist" | "settings" | "slides" | "welcomes" | "meetingPhotos" | "eventPhotos" | "birthdays" | "rank"> => ({ playlist, settings: TV_DEFAULT_SETTINGS, slides: [] });
  const row = (change: Partial<TvPlayItem> = {}): TvPlayItem => ({ id: "h1", kind: "hitung_mundur", title: "Rapat Direksi", body: "Ruang Nagapadma", seconds: 20, at: AT, ...change });

  it("plays as a slide with its name, its note and its target", () => {
    expect(playlistOf(feed([row()]))).toEqual([{ key: "item-h1", kind: "hitung", title: "Rapat Direksi", note: "Ruang Nagapadma", at: AT, seconds: 20 }]);
  });
  it("is passed over when it has no target that can be read", () => {
    expect(playlistOf(feed([row({ at: undefined })]))).toEqual([]);
    expect(playlistOf(feed([row({ at: "bukan tanggal" })]))).toEqual([]);
  });
  it("is named by what it counts to", () => {
    expect(itemLabel(playlistOf(feed([row()]))[0])).toBe("Hitung mundur: Rapat Direksi");
  });
});

describe("adding and changing a countdown", () => {
  it("needs a name and either a clock time or minutes", () => {
    expect(tvItemCreateSchema.safeParse({ kind: "hitung_mundur", title: "Rapat Direksi", at: AT }).success).toBe(true);
    expect(tvItemCreateSchema.safeParse({ kind: "hitung_mundur", title: "Istirahat", minutes: 15, pin: true, corner: "kanan-bawah" }).success).toBe(true);
    expect(tvItemCreateSchema.safeParse({ kind: "hitung_mundur", title: "", at: AT }).success).toBe(false);
    expect(tvItemCreateSchema.safeParse({ kind: "hitung_mundur", title: "Rapat Direksi" }).success).toBe(false);
  });
  it("keeps a timer between one minute and twelve hours", () => {
    expect(tvItemCreateSchema.safeParse({ kind: "hitung_mundur", title: "Timer", minutes: 0 }).success).toBe(false);
    expect(tvItemCreateSchema.safeParse({ kind: "hitung_mundur", title: "Timer", minutes: 721 }).success).toBe(false);
    expect(tvItemCreateSchema.safeParse({ kind: "hitung_mundur", title: "Timer", minutes: 720 }).success).toBe(true);
  });
  it("takes a target only as one whole instant with its zone, never a bare clock time", () => {
    expect(tvItemCreateSchema.safeParse({ kind: "hitung_mundur", title: "Rapat", at: "2026-12-16T14:00:00" }).success).toBe(false);
    expect(tvItemCreateSchema.safeParse({ kind: "hitung_mundur", title: "Rapat", at: "2026-12-16T07:00:00Z" }).success).toBe(true);
  });
  it("takes only the two bottom corners", () => {
    expect(tvItemCreateSchema.safeParse({ kind: "hitung_mundur", title: "Rapat", at: AT, corner: "kanan-atas" }).success).toBe(false);
    expect(tvItemPatchSchema.safeParse({ pin: true, corner: "kiri-bawah" }).success).toBe(true);
    expect(tvItemPatchSchema.safeParse({ at: AT }).success).toBe(true);
    expect(tvItemPatchSchema.safeParse({ at: "kapan-kapan" }).success).toBe(false);
  });
});
