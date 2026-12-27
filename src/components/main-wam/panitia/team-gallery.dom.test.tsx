// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "@/components/main-wam/ui";
import { mainWamApi } from "@/lib/routes";
import type { TeamGalleryData } from "@/lib/server/main-wam/fotografer/team";

const add = vi.fn(async (files: File[], album: string) => ({ added: files.length, skipped: 0, duplicates: 0, album }));
const snapshot = { items: [], counts: { menunggu: 0, disiapkan: 0, mengirim: 0, selesai: 0, dilewati: 0, gagal: 0 }, active: 0, invalid: false };
vi.mock("./teamUploader", () => ({ teamUploader: () => ({ add, clearFinished: () => undefined, subscribe: () => () => undefined, snapshot: () => snapshot, onKept: () => () => undefined, retry: () => undefined, remove: () => undefined }) }));
const { TeamGallery } = await import("./TeamGallery");

const photo = { id: "p1", urls: { tile: "/a.jpg", medium: "/b.jpg", view: "", download: "" }, fileName: "", width: 4, height: 3, takenAt: "2027-01-06T03:00:00.000Z", album: { id: "a", title: "Night Bingo", key: "umum", day: null }, photographer: { id: "t", name: "Tim WAM", label: null } };
const data = (over: Partial<TeamGalleryData> = {}): TeamGalleryData => ({
  person: "p", all: false, suggested: "hari:2027-01-06", storageReady: true, open: true,
  choices: [{ key: "umum", kind: "umum", title: "Umum", subtitle: "", day: null }, { key: "hari:2027-01-06", kind: "hari", title: "Seluruh hari", subtitle: "", day: "2027-01-06" }],
  photos: { items: [photo], next: null, total: 1, counts: null, migrated: true }, ...over,
});
const show = (over?: Partial<TeamGalleryData>) => render(<ToastProvider><TeamGallery {...data(over)} /></ToastProvider>);
const pick = (...files: File[]) => fireEvent.change(screen.getByTestId("pilih-foto"), { target: { files } });

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});
beforeEach(() => { add.mockClear(); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Unggah ke Galeri", () => {
  it("asks once, naming the album and who will see it, before anything is sent", async () => {
    show();
    pick(new File(["a"], "a.jpg", { type: "image/jpeg" }), new File(["b"], "b.mp4", { type: "video/mp4" }), new File(["c"], "c.heic", { type: "" }));
    expect(await screen.findByText("Kirim 2 foto?")).toBeTruthy();
    expect(screen.getByText(/Masuk ke album Seluruh hari, Rab, 6 Jan\. Semua peserta langsung bisa melihat/)).toBeTruthy();
    expect(add).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    await waitFor(() => expect(add).toHaveBeenCalledTimes(1));
    expect(add.mock.calls[0][0]).toHaveLength(2);
    expect(add.mock.calls[0][1]).toBe("hari:2027-01-06");
  });

  it("refuses a video in plain words", async () => {
    show();
    pick(new File(["b"], "b.mp4", { type: "video/mp4" }));
    expect(await screen.findByText("Pilih foto, bukan video atau berkas lain.")).toBeTruthy();
    expect(screen.queryByText(/^Kirim \d/)).toBeNull();
  });

  it("takes one photo back out of Galeri after a question", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ ok: true, data: null, message: "" }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetch);
    show();
    fireEvent.click(screen.getByRole("button", { name: /Buka foto Night Bingo/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Hapus dari Galeri" }));
    expect(fetch).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Hapus" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: /Buka foto/ })).toBeNull());
    expect(fetch).toHaveBeenCalledWith(mainWamApi.fieldPhoto("p1"), expect.objectContaining({ method: "DELETE" }));
  });

  it("says whose photos these are, and closes the button while Admin has stopped it", () => {
    show({ all: true, open: false });
    expect(screen.getByRole("heading", { name: "Foto dari tim (1)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pilih foto" })).toHaveProperty("disabled", true);
    expect(screen.getByText("Unggah foto sedang dimatikan")).toBeTruthy();
  });
});
