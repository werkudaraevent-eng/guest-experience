import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import type { TvSongPlay } from "@/lib/pra-wam/tv";
import { LyricSlide } from "./LyricSlide";

// jsdom has no media: the audio's clock is ours to set; play() refuses sound, as a TV browser may.
let now = 0;
let stopped = true;
beforeEach(() => {
  now = 0; stopped = true;
  Object.defineProperty(HTMLMediaElement.prototype, "currentTime", { configurable: true, get: () => now, set: (value: number) => { now = value; } });
  Object.defineProperty(HTMLMediaElement.prototype, "paused", { configurable: true, get: () => stopped });
  HTMLMediaElement.prototype.play = vi.fn(function (this: HTMLMediaElement) {
    if (!this.muted) return Promise.reject(new Error("NotAllowedError"));
    stopped = false; this.dispatchEvent(new Event("playing")); return Promise.resolve();
  });
  HTMLMediaElement.prototype.pause = vi.fn(() => { stopped = true; });
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

// Neutral placeholder lines only: no real song's words.
const song: TvSongPlay = { title: "Lagu Contoh", artist: "", lines: [{ text: "Baris satu", at: 1 }, { text: "Baris dua", at: 3 }], audio: "/api/tv/lirik/x/audio", duration: 30 };

describe("LyricSlide on a TV board", () => {
  it("plays silent when sound is refused (and says how to turn it on), follows the audio, and goes on when the song ends", async () => {
    const onEnd = vi.fn();
    render(<LyricSlide song={song} title="Lagu Contoh" loop={false} sound onEnd={onEnd} />);
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(screen.getByRole("note").textContent).toContain("Suara belum menyala");
    now = 3.5;
    act(() => { document.querySelector("audio")!.dispatchEvent(new Event("timeupdate")); });
    expect(screen.getByTestId("lyrics-now").textContent).toBe("Baris dua");
    act(() => { document.querySelector("audio")!.dispatchEvent(new Event("ended")); });
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});
