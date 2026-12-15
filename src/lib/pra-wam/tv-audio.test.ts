import { describe, expect, it } from "vitest";
import { audioMime, isAudioFile, playlistOf, sniffAudio, TV_AUDIO_BYTES, TV_AUDIO_PREFIX, TV_DEFAULT_SETTINGS, tvAudioConfirmSchema, tvAudioKey, tvAudioStartSchema, tvItemPatchSchema, type TvPlayItem } from "./tv";

const bytes = (...values: (number | string)[]) => Uint8Array.from(values.flatMap(value => typeof value === "string" ? [...value].map(char => char.charCodeAt(0)) : [value]));
const ITEM = "0b7a0f1c-5a43-4d6e-9d6c-6a0d3f0a9b11";

describe("what a sound file is by its first bytes", () => {
  it("knows an MP3 by its ID3 tag or by a frame", () => {
    expect(sniffAudio(bytes("ID3", 4, 0, 0, 0, 0, 0, 0, 0))).toBe("audio/mpeg");
    expect(sniffAudio(bytes(0xff, 0xfb, 0x90, 0x00, 0, 0, 0, 0))).toBe("audio/mpeg");
  });
  it("knows an M4A by ftyp, an OGG by OggS and a WAV by RIFF and WAVE", () => {
    expect(sniffAudio(bytes(0, 0, 0, 0x20, "ftypM4A ", 0, 0, 0, 0))).toBe("audio/mp4");
    expect(sniffAudio(bytes("OggS", 0, 2, 0, 0, 0, 0, 0))).toBe("audio/ogg");
    expect(sniffAudio(bytes("RIFF", 1, 2, 3, 4, "WAVE", "fmt "))).toBe("audio/wav");
  });
  it("refuses a picture, a document, and a RIFF that is not a WAV", () => {
    expect(sniffAudio(bytes(0x89, "PNG", 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0))).toBeNull();
    expect(sniffAudio(bytes("%PDF-1.7", 0, 0, 0, 0, 0, 0, 0, 0))).toBeNull();
    expect(sniffAudio(bytes("RIFF", 1, 2, 3, 4, "AVI ", "LIST"))).toBeNull();
    expect(sniffAudio(new Uint8Array())).toBeNull();
  });
});

describe("what a browser calls a sound file", () => {
  it("takes the usual names for the four kinds", () => {
    expect(audioMime({ type: "audio/mpeg", name: "a.mp3" })).toBe("audio/mpeg");
    expect(audioMime({ type: "audio/mp3", name: "a.mp3" })).toBe("audio/mpeg");
    expect(audioMime({ type: "audio/x-m4a", name: "a.m4a" })).toBe("audio/mp4");
    expect(audioMime({ type: "audio/x-wav", name: "a.wav" })).toBe("audio/wav");
    expect(audioMime({ type: "audio/ogg", name: "a.ogg" })).toBe("audio/ogg");
  });
  it("reads the ending when the computer names no type, and refuses what it cannot tell", () => {
    expect(audioMime({ type: "", name: "Lagu Kantor.MP3" })).toBe("audio/mpeg");
    expect(audioMime({ type: "application/octet-stream", name: "salam.m4a" })).toBe("audio/mp4");
    expect(audioMime({ type: "", name: "catatan.txt" })).toBeNull();
    expect(audioMime({ type: "video/mp4", name: "klip.mp4" })).toBeNull();
    expect(audioMime({ type: "image/png", name: "a.mp3" })).toBeNull();
  });
});

describe("the sound file's place in storage", () => {
  it("is under its own folder, with the ending of its kind", () => {
    expect(tvAudioKey("abc", "audio/mpeg")).toBe(`${TV_AUDIO_PREFIX}abc.mp3`);
    expect(tvAudioKey("abc", "audio/mp4")).toBe(`${TV_AUDIO_PREFIX}abc.m4a`);
    expect(isAudioFile(tvAudioKey("abc", "audio/ogg"))).toBe(true);
    expect(isAudioFile("pra-wam/tv/video-abc.mp4")).toBe(false);
    expect(isAudioFile("pra-wam/tv/image-abc.webp")).toBe(false);
  });
});

describe("agreeing to an upload", () => {
  it("needs the picture row, a kind of sound that is taken, and a size within 20 MB", () => {
    expect(tvAudioStartSchema.safeParse({ itemId: ITEM, mime: "audio/mpeg", size: 3_000_000 }).success).toBe(true);
    expect(tvAudioStartSchema.safeParse({ itemId: ITEM, mime: "audio/mpeg", size: TV_AUDIO_BYTES }).success).toBe(true);
    expect(tvAudioStartSchema.safeParse({ itemId: ITEM, mime: "audio/mpeg", size: TV_AUDIO_BYTES + 1 }).success).toBe(false);
    expect(tvAudioStartSchema.safeParse({ itemId: ITEM, mime: "audio/mpeg", size: 0 }).success).toBe(false);
    expect(tvAudioStartSchema.safeParse({ itemId: ITEM, mime: "video/mp4", size: 1000 }).success).toBe(false);
    expect(tvAudioStartSchema.safeParse({ itemId: "bukan-uuid", mime: "audio/mpeg", size: 1000 }).success).toBe(false);
  });
  it("keeps the name short and optional when it is confirmed", () => {
    const base = { itemId: ITEM, mime: "audio/mpeg", size: 1000, key: `${TV_AUDIO_PREFIX}x.mp3`, token: "1.abc" };
    expect(tvAudioConfirmSchema.parse(base).name).toBe("");
    expect(tvAudioConfirmSchema.parse({ ...base, name: "  Lagu kantor  " }).name).toBe("Lagu kantor");
    expect(tvAudioConfirmSchema.safeParse({ ...base, name: "a".repeat(121) }).success).toBe(false);
  });
  it("lets a row's sound be taken away, and only by that one switch", () => {
    expect(tvItemPatchSchema.safeParse({ removeAudio: true }).success).toBe(true);
    expect(tvItemPatchSchema.safeParse({ removeAudio: false }).success).toBe(false);
  });
});

describe("a picture with sound in the playlist", () => {
  const feed = (playlist: TvPlayItem[]): Parameters<typeof playlistOf>[0] => ({ playlist, settings: TV_DEFAULT_SETTINGS, slides: [] });
  const picture = (more: Partial<TvPlayItem> = {}): TvPlayItem => ({ id: "s1", kind: "gambar", title: "Poster", body: "", seconds: 10, src: "/api/tv/image/s1", ...more });

  it("carries its sound's address to the board", () => {
    expect(playlistOf(feed([picture({ audio: "/api/tv/audio/r1" })]))).toEqual([
      { key: "item-s1", kind: "gambar", seconds: 10, slide: { id: "s1", title: "Poster", seconds: 10, src: "/api/tv/image/s1" }, audio: "/api/tv/audio/r1" },
    ]);
  });
  it("carries nothing when it has none, so a picture is as it always was", () => {
    const [item] = playlistOf(feed([picture()]));
    expect(item).not.toHaveProperty("audio");
  });
  it("never gives a sound to anything but a picture", () => {
    const items = playlistOf(feed([{ id: "t", kind: "teks", title: "Info", body: "Halo", seconds: 10, audio: "/api/tv/audio/r1" }]));
    expect(items).toHaveLength(1);
    expect(items[0]).not.toHaveProperty("audio");
  });
});
