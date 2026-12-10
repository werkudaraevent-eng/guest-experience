import { describe, expect, it } from "vitest";
import { asSessionSongs, sessionSongsSchema, songId, stanzasOf, tidyLyrics } from "./session-songs";

const session = "00000000-0000-4000-8000-000000000601";

describe("Lirik lagu di sesi", () => {
  it("tidies pasted lyrics: plain line ends, no trailing spaces, one blank line between stanzas", () => {
    expect(tidyLyrics("  Baris satu  \r\nBaris   dua\r\n\r\n\r\n\nBait dua\n\n")).toBe("Baris satu\nBaris dua\n\nBait dua");
  });
  it("splits a song into stanzas", () => {
    expect(stanzasOf("Satu\nDua\n\n\nTiga")).toEqual([["Satu", "Dua"], ["Tiga"]]);
  });
  it("refuses a song without a title or without words", () => {
    expect(sessionSongsSchema.safeParse({ sessionIds: [session], songs: [{ id: "lagu-1", title: " ", by: "", lyrics: "Baris" }] }).success).toBe(false);
    expect(sessionSongsSchema.safeParse({ sessionIds: [session], songs: [{ id: "lagu-1", title: "Lagu", by: "", lyrics: " \n\n " }] }).success).toBe(false);
    const ok = sessionSongsSchema.parse({ sessionIds: [session], songs: [{ id: "lagu-1", title: " Lagu ", lyrics: "Baris \n\n\nBait" }] });
    expect(ok.songs[0]).toEqual({ id: "lagu-1", title: "Lagu", by: "", lyrics: "Baris\n\nBait" });
  });
  it("reads what is stored safely, keeping the good songs", () => {
    expect(asSessionSongs(null)).toEqual({ sessionIds: [], songs: [] });
    expect(asSessionSongs({ sessionIds: [session, "bukan-id"], songs: [{ id: "lagu-1", title: "Lagu", by: "", lyrics: "Baris" }, { title: 3 }] }))
      .toEqual({ sessionIds: [session], songs: [{ id: "lagu-1", title: "Lagu", by: "", lyrics: "Baris" }] });
  });
  it("gives a new song an id no other song has", () => {
    expect(songId([])).toBe("lagu-1");
    expect(["lagu-1", "lagu-3"]).not.toContain(songId(["lagu-1", "lagu-3"]));
  });
});
