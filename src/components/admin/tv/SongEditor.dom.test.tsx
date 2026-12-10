import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { SongAdmin } from "@/lib/tv/songs";
import { SongEditor } from "./SongEditor";

// next/font only runs inside Next's compiler.
vi.mock("@/components/wishing/font", () => ({ wishFonts: "", wishCaps: { variable: "" }, wishScript: { variable: "" }, wishSerif: { variable: "" }, wishBody: { variable: "" } }));

// jsdom has no modal dialogs and no media: a sheet is open when it has the attribute; the audio's clock is ours to set.
HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
let now = 0;
beforeEach(() => {
  now = 0;
  Object.defineProperty(HTMLMediaElement.prototype, "currentTime", { configurable: true, get: () => now, set: (value: number) => { now = value; } });
  Object.defineProperty(HTMLMediaElement.prototype, "paused", { configurable: true, get: () => true });
  HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  HTMLMediaElement.prototype.pause = vi.fn();
  vi.stubGlobal("requestAnimationFrame", () => 0);
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

// Neutral placeholder lines only: no real song's words.
const song: SongAdmin = {
  id: "6b1f3c1e-0000-4000-8000-000000000001", title: "Lagu Contoh", artist: "Paduan Suara", hasAudio: true, audioMime: "audio/mpeg", audioBytes: 4_000_000, duration: 120, updatedAt: "2026-12-10T00:00:00Z",
  lines: [{ text: "Baris pertama", at: null }, { text: "Baris kedua", at: null }, { text: "", at: null }, { text: "Baris ketiga", at: null }],
};
const show = (confirm = vi.fn(() => Promise.resolve(true))) => {
  const onSaved = vi.fn();
  render(<SongEditor song={song} storageReady confirm={confirm} onSaved={onSaved} onClose={() => undefined} />);
  return { onSaved, confirm };
};
const rowOf = (text: string) => within(screen.getByRole("list", { name: "Baris lirik" })).getByText(text).closest("li")!;
const timeOf = (text: string) => rowOf(text).querySelector("button")!.textContent;

describe("SongEditor: Tandai waktu", () => {
  it("stamps the audio's time on the next line, by button and by Space, undoes, nudges, and saves the times", async () => {
    const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() => Promise.resolve(new Response(JSON.stringify({ ok: true, message: "Lagu tersimpan.", data: { ready: true, storageReady: true, songs: [] } }), { status: 200, headers: { "Content-Type": "application/json" } })));
    vi.stubGlobal("fetch", fetch);
    const { onSaved } = show();
    fireEvent.click(screen.getByRole("button", { name: "Tandai waktu" }));
    expect(screen.getByTestId("stamp").textContent).toContain("Baris pertama");

    now = 3.456;
    fireEvent.click(screen.getByTestId("stamp"));
    expect(timeOf("Baris pertama")).toBe("0:03.46");
    expect(screen.getByTestId("stamp").textContent).toContain("Baris kedua");

    now = 7;
    fireEvent.keyDown(document.body, { key: " " });
    expect(timeOf("Baris kedua")).toBe("0:07.00");

    // Ulangi baris: the last stamp goes, and the audio steps back to stamp it again.
    fireEvent.click(screen.getByRole("button", { name: "Ulangi baris" }));
    expect(timeOf("Baris kedua")).toBe("—");
    expect(now).toBe(5);

    now = 6.5;
    fireEvent.keyDown(document.body, { key: " " });
    fireEvent.click(screen.getByRole("button", { name: "Baris kedua: 0,25 detik lebih lambat" }));
    expect(timeOf("Baris kedua")).toBe("0:06.75");

    // The line being sung is lit as the audio plays (its own clock, read on its events).
    now = 6.8;
    act(() => { document.querySelector("audio")!.dispatchEvent(new Event("timeupdate")); });
    expect(rowOf("Baris kedua").getAttribute("aria-current")).toBe("true");

    fireEvent.submit(document.querySelector("form")!);
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe(`/api/admin/wam/tv/songs/${song.id}`);
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body as string).lines).toEqual([{ text: "Baris pertama", at: 3.46 }, { text: "Baris kedua", at: 6.75 }, { text: "", at: null }, { text: "Baris ketiga", at: null }]);
  });

  it("Mulai ulang penandaan clears every time after a confirmation", async () => {
    const { confirm } = show();
    fireEvent.click(screen.getByRole("button", { name: "Tandai waktu" }));
    now = 2;
    fireEvent.click(screen.getByTestId("stamp"));
    fireEvent.click(screen.getByRole("button", { name: "Mulai ulang penandaan" }));
    await waitFor(() => expect(timeOf("Baris pertama")).toBe("—"));
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ title: "Mulai ulang penandaan?", danger: true }));
  });

  it("keeps the times of unchanged lines when the lyrics are edited", () => {
    render(<SongEditor song={{ ...song, lines: [{ text: "Baris pertama", at: 1 }, { text: "Baris kedua", at: 2 }] }} storageReady confirm={() => Promise.resolve(true)} onSaved={() => undefined} onClose={() => undefined} />);
    fireEvent.change(screen.getByLabelText("Lirik"), { target: { value: "Baris pertama\nBaris sisipan\nBaris kedua" } });
    fireEvent.click(screen.getByRole("button", { name: "Tandai waktu" }));
    expect(timeOf("Baris pertama")).toBe("0:01.00");
    expect(timeOf("Baris sisipan")).toBe("—");
    expect(timeOf("Baris kedua")).toBe("0:02.00");
  });
});
