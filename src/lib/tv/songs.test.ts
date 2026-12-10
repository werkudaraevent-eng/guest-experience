import { describe, expect, it } from "vitest";
import {
  audioMatches, clock, isSongAudioKey, lineAt, linesToText, lyricState, nextLineIn, nextUntimed, parseLyrics, songAudioConfirmSchema, songAudioKey, songAudioMime,
  songCreateSchema, songLinesOf, sniffAudio, stampLine, timingSummary, type SongLine,
} from "./songs";

// Neutral placeholder lines only: no real song's words.
const sung = (text: string, at: number | null = null): SongLine => ({ text, at });
const gap: SongLine = { text: "", at: null };

describe("parseLyrics", () => {
  it("trims lines, keeps one stanza break for several blank lines, none at the ends", () => {
    expect(parseLyrics("\n\n  Baris satu  \r\nBaris   dua\n\n\n\nBaris tiga\n\n")).toEqual([sung("Baris satu"), sung("Baris dua"), gap, sung("Baris tiga")]);
  });
  it("keeps the time of a line pasted again, and of lines around an inserted one", () => {
    const before = [sung("Baris satu", 1), sung("Baris dua", 4), gap, sung("Baris tiga", 9)];
    expect(parseLyrics("Baris satu\nBaris baru\nBaris dua\n\nBaris tiga", before)).toEqual([sung("Baris satu", 1), sung("Baris baru"), sung("Baris dua", 4), gap, sung("Baris tiga", 9)]);
  });
  it("keeps the time of a line changed in place, drops the time of a removed line", () => {
    const before = [sung("Baris satu", 1), sung("Baris dua", 4), sung("Baris tiga", 9)];
    expect(parseLyrics("Baris satu\nBaris dua diperbaiki\nBaris tiga", before)).toEqual([sung("Baris satu", 1), sung("Baris dua diperbaiki", 4), sung("Baris tiga", 9)]);
    expect(parseLyrics("Baris satu\nBaris tiga", before)).toEqual([sung("Baris satu", 1), sung("Baris tiga", 9)]);
  });
  it("round-trips through the text box", () => {
    const lines = [sung("A", 1), gap, sung("B", 2)];
    expect(parseLyrics(linesToText(lines), lines)).toEqual(lines);
  });
});

describe("where the song is", () => {
  const lines = [sung("Pembuka", 2), sung("Kedua", 5), gap, sung("Ketiga", 30), sung("Belum ditandai"), sung("Penutup", 40)];
  it("lineAt is the last marked line at or before t, never a break", () => {
    expect(lineAt(lines, 0)).toBe(-1);
    expect(lineAt(lines, 2)).toBe(0);
    expect(lineAt(lines, 29.9)).toBe(1);
    expect(lineAt(lines, 35)).toBe(3);
    expect(lineAt(lines, 99)).toBe(5);
  });
  it("nextLineIn skips breaks and unmarked lines", () => {
    expect(nextLineIn(lines, 1, 6)).toEqual({ index: 3, seconds: 24 });
    expect(nextLineIn(lines, 3, 31)).toEqual({ index: 5, seconds: 9 });
    expect(nextLineIn(lines, 5, 41)).toBeNull();
  });
  it("lyricState: intro gap, line, instrumental gap, outro", () => {
    const intro = lyricState([sung("Satu", 10), sung("Dua", 12)], 3);
    expect(intro.current).toBe(-1);
    expect(intro.gap).toEqual({ seconds: 7, index: 0 });
    expect(intro.next).toEqual([0, 1]);
    // Just sung: no gap yet; after its hold, the long wait to "Ketiga" is a gap.
    expect(lyricState(lines, 5.5).gap).toBeNull();
    expect(lyricState(lines, 12)).toMatchObject({ current: 1, previous: 0, gap: { seconds: 18, index: 3 } });
    // A short wait is not a gap.
    expect(lyricState([sung("Satu", 1), sung("Dua", 5)], 4.5).gap).toBeNull();
    expect(lyricState(lines, 60)).toMatchObject({ current: 5, outro: true, next: [] });
    expect(lyricState(lines, 40.5).outro).toBe(false);
  });
  it("a short intro is not a gap", () => {
    expect(lyricState([sung("Satu", 2)], 0).gap).toBeNull();
  });
});

describe("marking", () => {
  it("stamps, finds the next untimed line, and sums up", () => {
    let lines = [sung("A"), gap, sung("B"), sung("C")];
    expect(timingSummary(lines)).toBe("0 dari 3 baris bertanda waktu");
    expect(nextUntimed(lines)).toBe(0);
    lines = stampLine(lines, 0, 1.234);
    expect(lines[0].at).toBe(1.23);
    expect(nextUntimed(lines)).toBe(2);
    lines = stampLine(stampLine(lines, 2, 3), 3, 4);
    expect(nextUntimed(lines)).toBe(-1);
    expect(timingSummary(lines)).toBe("Semua 3 baris bertanda waktu");
    expect(timingSummary([])).toBe("Belum ada lirik");
  });
  it("clock", () => {
    expect(clock(65)).toBe("1:05");
    expect(clock(65.256, true)).toBe("1:05.26");
    expect(clock(59.999, true)).toBe("1:00.00");
    expect(clock(-3)).toBe("0:00");
  });
});

describe("audio files", () => {
  it("names the kind from the browser's type or the file's name", () => {
    expect(songAudioMime("audio/mpeg", "a.mp3")).toBe("audio/mpeg");
    expect(songAudioMime("audio/mp3", "a")).toBe("audio/mpeg");
    expect(songAudioMime("audio/x-wav", "a.wav")).toBe("audio/wav");
    expect(songAudioMime("", "Lagu.M4A")).toBe("audio/x-m4a");
    expect(songAudioMime("", "a.oga")).toBe("audio/ogg");
    expect(songAudioMime("video/mp4", "a.mp4")).toBeNull();
    expect(songAudioMime("", "a.flac")).toBeNull();
  });
  it("sniffs the first bytes", () => {
    const bytes = (...values: (number | string)[]) => new Uint8Array(values.flatMap(value => typeof value === "string" ? [...value].map(char => char.charCodeAt(0)) : [value]));
    expect(sniffAudio(bytes("ID3", 4, 0, 0))).toBe("mpeg");
    expect(sniffAudio(bytes(0xff, 0xfb, 0x90, 0x64))).toBe("mpeg");
    expect(sniffAudio(bytes(0, 0, 0, 0x20, "ftypM4A "))).toBe("mp4");
    expect(sniffAudio(bytes("RIFF", 1, 2, 3, 4, "WAVE"))).toBe("wav");
    expect(sniffAudio(bytes("OggS", 0))).toBe("ogg");
    expect(sniffAudio(bytes("%PDF-1.7"))).toBeNull();
    expect(sniffAudio(bytes(0xff))).toBeNull();
  });
  it("matches the kind said with the kind found", () => {
    expect(audioMatches("audio/mpeg", "mpeg")).toBe(true);
    expect(audioMatches("audio/mpeg", "mp4")).toBe(false);
    expect(audioMatches("audio/aac", "mp4")).toBe(true);
    expect(audioMatches("audio/aac", "mpeg")).toBe(true);
    expect(audioMatches("audio/x-m4a", "mp4")).toBe(true);
    expect(audioMatches("audio/wav", "ogg")).toBe(false);
    expect(audioMatches("audio/ogg", null)).toBe(false);
  });
  it("keeps keys under the song", () => {
    const id = "6b1f3c1e-0000-4000-8000-000000000001";
    const key = songAudioKey(id, "f", "audio/x-m4a");
    expect(key).toBe(`tv/lirik/${id}/f.m4a`);
    expect(isSongAudioKey(id, key)).toBe(true);
    expect(isSongAudioKey(id, "tv/lirik/lain/f.mp3")).toBe(false);
    expect(isSongAudioKey(id, `tv/lirik/${id}/../x.mp3`)).toBe(false);
  });
});

describe("schemas and stored lines", () => {
  it("validates a new song and an upload", () => {
    expect(songCreateSchema.safeParse({ title: "  " }).success).toBe(false);
    expect(songCreateSchema.parse({ title: " Lagu " })).toEqual({ title: "Lagu", artist: "", lines: [] });
    expect(songCreateSchema.safeParse({ title: "x", lines: Array.from({ length: 301 }, () => sung("a")) }).success).toBe(false);
    const upload = { songId: "6b1f3c1e-0000-4000-8000-000000000001", mime: "audio/mpeg", size: 1000, key: "k", token: "t" };
    expect(songAudioConfirmSchema.safeParse(upload).success).toBe(true);
    expect(songAudioConfirmSchema.safeParse({ ...upload, size: 31 * 1024 * 1024 }).success).toBe(false);
    expect(songAudioConfirmSchema.safeParse({ ...upload, mime: "video/mp4" }).success).toBe(false);
  });
  it("reads only real lines from the database", () => {
    expect(songLinesOf([{ text: "A", at: 1 }, { text: "", at: 3 }, { text: "B", at: "x" }, null, 5])).toEqual([sung("A", 1), gap, sung("B")]);
    expect(songLinesOf("x")).toEqual([]);
  });
});
