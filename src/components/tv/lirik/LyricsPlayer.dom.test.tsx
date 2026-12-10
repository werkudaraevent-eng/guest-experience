import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { PublicSong } from "@/lib/tv/songs";
import { LyricsPlayer } from "./LyricsPlayer";

// next/font only runs inside Next's compiler.
vi.mock("@/components/wishing/font", () => ({ wishFonts: "", wishCaps: { variable: "" }, wishScript: { variable: "" }, wishSerif: { variable: "" }, wishBody: { variable: "" } }));

// jsdom has no media: the audio's clock is ours to set, and its events are sent by hand.
let now = 0;
let stopped = true;
beforeEach(() => {
  now = 0; stopped = true;
  Object.defineProperty(HTMLMediaElement.prototype, "currentTime", { configurable: true, get: () => now, set: (value: number) => { now = value; } });
  Object.defineProperty(HTMLMediaElement.prototype, "paused", { configurable: true, get: () => stopped });
  Object.defineProperty(HTMLMediaElement.prototype, "duration", { configurable: true, get: () => 60 });
  HTMLMediaElement.prototype.play = vi.fn(function (this: HTMLMediaElement) { stopped = false; this.dispatchEvent(new Event("play")); return Promise.resolve(); });
  HTMLMediaElement.prototype.pause = vi.fn(function (this: HTMLMediaElement) { stopped = true; this.dispatchEvent(new Event("pause")); });
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

// Neutral placeholder lines only: no real song's words.
const song: PublicSong = {
  id: "6b1f3c1e-0000-4000-8000-000000000001", title: "Lagu Contoh", artist: "Paduan Suara", duration: 60, hasAudio: true,
  lines: [{ text: "Baris satu", at: 2 }, { text: "Baris dua", at: 4 }, { text: "", at: null }, { text: "Baris tiga", at: 20 }, { text: "Baris empat", at: 22 }],
};
const at = (seconds: number) => { now = seconds; act(() => { document.querySelector("audio")!.dispatchEvent(new Event("timeupdate")); }); };
const current = () => screen.queryByTestId("lyrics-now")?.textContent ?? null;

describe("LyricsPlayer", () => {
  it("opens on the title with Mulai, then follows the audio's clock line by line, gaps and jumps included", () => {
    render(<LyricsPlayer song={song} />);
    expect(screen.getByRole("heading", { name: "Lagu Contoh" })).toBeTruthy();
    expect(screen.getByText("Paduan Suara")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Mulai/ }));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();

    at(0.5);
    expect(current()).toBeNull();
    at(2.1);
    expect(current()).toBe("Baris satu");
    expect(screen.getByTestId("lyrics-next").textContent).toBe("Baris duaBaris tiga");
    at(4.2);
    expect(current()).toBe("Baris dua");
    // After "Baris dua" is sung, the long wait to "Baris tiga" is an instrumental gap with a countdown.
    at(10);
    expect(current()).toBeNull();
    expect(screen.getByRole("img", { name: "Musik. Baris berikutnya dalam 10 detik." })).toBeTruthy();
    // A jump lands on the right line; the stanza break is never the line being sung.
    at(21);
    expect(current()).toBe("Baris tiga");
    at(3);
    expect(current()).toBe("Baris satu");
  });

  it("keys: Space pauses and plays, arrows move five seconds, Home starts over; the end shows Selamat Natal", () => {
    render(<LyricsPlayer song={song} />);
    fireEvent.keyDown(window, { key: " " });
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: " " });
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled();
    now = 10;
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(now).toBe(15);
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(now).toBe(5);
    fireEvent.keyDown(window, { key: "Home" });
    expect(now).toBe(0);
    act(() => { document.querySelector("audio")!.dispatchEvent(new Event("ended")); });
    expect(screen.getByText("Selamat Natal")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Putar lagi/ }));
    expect(screen.queryByText("Selamat Natal")).toBeNull();
  });

  it("without audio: says so, and the operator moves the lines", () => {
    render(<LyricsPlayer song={{ ...song, hasAudio: false }} />);
    expect(screen.getByText(/belum punya audio/)).toBeTruthy();
    expect(document.querySelector("audio")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Mulai/ }));
    expect(current()).toBeNull();
    fireEvent.keyDown(window, { key: " " });
    expect(current()).toBe("Baris satu");
    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(current()).toBe("Baris tiga");
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(current()).toBe("Baris dua");
    fireEvent.keyDown(window, { key: " " });
    fireEvent.keyDown(window, { key: " " });
    fireEvent.keyDown(window, { key: " " });
    expect(screen.getByText("Selamat Natal")).toBeTruthy();
  });
});
