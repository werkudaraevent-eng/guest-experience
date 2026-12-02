import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import axe from "axe-core";
import { unzipSync } from "fflate";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { sampleAlbumPages, sampleAlbums } from "@/lib/main-wam/fotografer/sample";
import { sampleGalleryMine, sampleTagged } from "@/lib/main-wam/momen/sample";
import { mainWamApi } from "@/lib/routes";
import { LangProvider } from "@/components/main-wam/i18n";
import { ToastProvider } from "@/components/main-wam/ui";
import { ActionsSlotContext } from "@/components/main-wam/shell/ShellSlots";
import type { DownloadItem } from "@/lib/main-wam/unduh/parts";
import type { IdPage } from "@/lib/main-wam/unduh/ids";
import { DownloadFailure } from "@/lib/main-wam/unduh/run";

/*
 * Galeri's select mode and download (keputusan 46) in a browser-like DOM, in all three tabs: a tile toggles and says so (aria-pressed, a
 * live count, a check), the bar says "N dipilih · Unduh", the menu selects what shows or everything through the light id list, a long press
 * starts it, "Unduh semua" counts honestly, and the ZIP parts come out of a fake fetch with the names, order and capture times promised.
 */

vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn(), refresh: vi.fn() }), usePathname: () => "/wam2026/momen/galeri" }));
let queued: unknown[] = [];
vi.mock("@/components/main-wam/momen/upload/QueueRunner", () => ({ MomenQueueRunner: () => null, useMomenQueue: () => ({ items: queued }) }));
let handler: (url: string) => unknown = () => ({});
const request = vi.fn(async (url: string) => ({ data: handler(url), message: "" }));
vi.mock("@/components/pra-wam/api", () => ({ praWamRequest: (url: string) => request(url), errorText: (error: Error) => error.message || "Gagal." }));

const { Gallery } = await import("@/components/main-wam/momen/Gallery");
const { SelectTile, LONG_PRESS_MS } = await import("./SelectTile");

class TestPointerEvent extends MouseEvent {
  pointerId: number; pointerType: string;
  constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerId = init.pointerId ?? 1; this.pointerType = init.pointerType ?? "touch"; }
}
beforeAll(() => {
  (window as unknown as { PointerEvent: unknown }).PointerEvent = TestPointerEvent;
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  window.matchMedia = window.matchMedia ?? ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as never;
});
beforeEach(() => { request.mockClear(); queued = []; handler = () => ({}); window.history.replaceState(null, "", "/wam2026/momen/galeri"); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const own = { items: sampleGalleryMine, next: null, total: sampleGalleryMine.length, migrated: true };
const tagged = { items: sampleTagged, next: null, total: sampleTagged.length, migrated: true };
const sessions = [{ id: sampleGalleryMine[0].sessionId!, title: "Pemaparan departemen" }];
/** Photos that come from the server (storage addresses), not the previews' local sample pictures: their file is the file route's. */
const realOwn = { ...own, items: sampleGalleryMine.map(photo => ({ ...photo, src: { kecil: `https://r2.example/${photo.id}-kecil.jpg`, besar: `https://r2.example/${photo.id}.jpg` } })) };
const props = { tab: "fotoku" as const, own, tagged, sessions, mozaik: true, migrated: true, nowIso: "2027-01-05T03:00:00Z" };
type GalleryProps = Parameters<typeof Gallery>[0];

/** What a fake download does: photos are small texts, files are kept instead of saved. */
function fakeDownload(over: { fetchBytes?: (item: DownloadItem) => Promise<Uint8Array>; mode?: "auto" | "ketuk" } = {}) {
  const saved: { name: string; blob: Blob }[] = [];
  const shared: File[] = [];
  const fetched: string[] = [];
  const demo = {
    mode: over.mode,
    deps: {
      fetchBytes: async (item: DownloadItem) => { fetched.push(item.url); return over.fetchBytes ? over.fetchBytes(item) : new TextEncoder().encode(`photo ${item.id}`); },
      download: (blob: Blob, name: string) => { saved.push({ name, blob }); },
      share: async (file: File) => { shared.push(file); return "dibagikan" as const; },
      pause: () => Promise.resolve(), wake: undefined,
    },
  };
  return { demo, saved, shared, fetched };
}

function ui(over: Partial<GalleryProps> = {}, lang: "id" | "en" = "id") {
  const slot = document.createElement("div");
  document.body.append(slot);
  const view = render(<LangProvider lang={lang}><ActionsSlotContext.Provider value={slot}><ToastProvider><Gallery {...props} {...over} /></ToastProvider></ActionsSlotContext.Provider></LangProvider>);
  return { ...view, slot: within(slot) };
}
const tiles = (name = "Fotomu") => within(screen.getByRole("list", { name })).getAllByRole("button");
const pressed = (name = "Fotomu") => tiles(name).map(tile => tile.getAttribute("aria-pressed"));
const readUnzip = async (blob: Blob) => unzipSync(await new Promise<Uint8Array>(resolve => { const reader = new FileReader(); reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer)); reader.readAsArrayBuffer(blob); }));

describe("select mode in Fotoku", () => {
  it("starts from Pilih in the top bar: every tile becomes a toggle (aria-pressed false), the bar says what to do, Unduh waits for a selection, Unduh semua steps aside", () => {
    const { slot } = ui();
    expect(screen.getByRole("button", { name: "Unduh semua (6 foto)" })).toBeTruthy();
    expect(pressed()).toEqual(Array(6).fill(null));
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    expect(pressed()).toEqual(Array(6).fill("false"));
    expect(screen.queryByRole("button", { name: /^Unduh semua/ })).toBeNull();
    const bar = screen.getByRole("group", { name: "Pilihan foto" });
    expect(within(bar).getByText("Ketuk foto untuk memilih")).toBeTruthy();
    expect((within(bar).getByRole("button", { name: "Unduh" }) as HTMLButtonElement).disabled).toBe(true);
    expect(slot.getByRole("button", { name: "Tentang unduhan" })).toBeTruthy();
    expect(slot.queryByRole("button", { name: "Pilih" })).toBeNull();
  });

  it("a tap toggles a tile and says so: aria-pressed, a check, 'N dipilih' in the bar and in a polite live region; one photo is Simpan foto, more is Unduh", () => {
    const { slot } = ui();
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    const [first, second] = tiles();
    fireEvent.click(first);
    expect(first.getAttribute("aria-pressed")).toBe("true");
    expect(first.querySelector("svg")).toBeTruthy(); // the check is drawn
    expect(second.querySelector("svg")).toBeNull();
    const bar = screen.getByRole("group", { name: "Pilihan foto" });
    expect(within(bar).getByText("1 dipilih")).toBeTruthy();
    expect(within(bar).getByRole("button", { name: "Simpan foto" })).toBeTruthy();
    fireEvent.click(second);
    expect(within(bar).getByText("2 dipilih")).toBeTruthy();
    expect(within(bar).getByRole("button", { name: "Unduh" })).toBeTruthy();
    const live = document.querySelector('[role="status"][aria-live="polite"]')!;
    expect(live.textContent).toBe("2 foto dipilih");
    fireEvent.click(first);
    expect(first.getAttribute("aria-pressed")).toBe("false");
    expect(within(bar).getByText("1 dipilih")).toBeTruthy();
  });

  it("a tile is a real button, so Space and Enter toggle it with the keyboard; a tap in select mode never opens the photo", () => {
    const { slot } = ui();
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    const [first] = tiles();
    expect(first.tagName).toBe("BUTTON");
    expect(first.getAttribute("type")).toBe("button");
    fireEvent.click(first);
    expect(screen.queryByRole("dialog", { name: /Fotomu/ })).toBeNull();
  });

  it("Shift extends the selection from the last photo to this one, in the order the grid shows", () => {
    const { slot } = ui();
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    const list = tiles();
    fireEvent.click(list[1]);
    fireEvent.click(list[4], { shiftKey: true });
    expect(pressed()).toEqual(["false", "true", "true", "true", "true", "false"]);
  });

  it("leaving select mode (Batal or Escape) clears it and keeps the very same grid, so the scroll position stays", () => {
    const { slot } = ui();
    const grid = screen.getByRole("list", { name: "Fotomu" });
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    fireEvent.click(tiles()[0]);
    fireEvent.click(slot.getByRole("button", { name: "Batal" }));
    expect(screen.getByRole("list", { name: "Fotomu" })).toBe(grid);
    expect(pressed()).toEqual(Array(6).fill(null));
    expect(screen.queryByRole("group", { name: "Pilihan foto" })).toBeNull();
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    fireEvent.click(tiles()[2]);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("group", { name: "Pilihan foto" })).toBeNull();
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    expect(pressed()).toEqual(Array(6).fill("false")); // nothing carried over
  });

  it("a photo waiting on this phone (Antre) cannot be selected: it is not on the server yet", () => {
    queued = [{ clientId: "q1", state: "antre", kecil: new Uint8Array([1, 2, 3]) }];
    Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: () => "blob:q" });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: () => undefined });
    const { slot } = ui();
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    const waiting = screen.getByRole("button", { name: "Fotomu, menunggu dikirim" }) as HTMLButtonElement;
    expect(waiting.disabled).toBe(true);
  });
});

describe("a long press", () => {
  it("starts select mode with that photo selected, and the tap that ends it neither opens nor toggles", () => {
    vi.useFakeTimers();
    const { slot } = ui();
    const [first] = tiles();
    fireEvent.pointerDown(first, { pointerType: "touch", clientX: 10, clientY: 10 });
    act(() => { vi.advanceTimersByTime(LONG_PRESS_MS + 20); });
    expect(slot.getByRole("button", { name: "Batal" })).toBeTruthy();
    expect(first.getAttribute("aria-pressed")).toBe("true");
    fireEvent.pointerUp(first, { pointerType: "touch" });
    fireEvent.click(first); // the click that follows the finger lifting
    expect(first.getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByRole("dialog")).toBeNull();
    // The next tap is an ordinary toggle again.
    fireEvent.click(first);
    expect(first.getAttribute("aria-pressed")).toBe("false");
  });

  it("is not a long press when the finger moves (a scroll) or lifts early, and a mouse has none", () => {
    vi.useFakeTimers();
    const { slot } = ui();
    const [first, second, third] = tiles();
    fireEvent.pointerDown(first, { pointerType: "touch", clientX: 10, clientY: 10 });
    fireEvent.pointerMove(first, { pointerType: "touch", clientX: 10, clientY: 60 });
    act(() => { vi.advanceTimersByTime(LONG_PRESS_MS + 20); });
    expect(slot.queryByRole("button", { name: "Batal" })).toBeNull();
    fireEvent.pointerDown(second, { pointerType: "touch" });
    act(() => { vi.advanceTimersByTime(100); });
    fireEvent.pointerUp(second, { pointerType: "touch" });
    act(() => { vi.advanceTimersByTime(LONG_PRESS_MS + 20); });
    expect(slot.queryByRole("button", { name: "Batal" })).toBeNull();
    fireEvent.pointerDown(third, { pointerType: "mouse" });
    act(() => { vi.advanceTimersByTime(LONG_PRESS_MS + 20); });
    expect(slot.queryByRole("button", { name: "Batal" })).toBeNull();
  });

  it("the tile itself: a tap opens (not selecting), a toggle is reported with the Shift key", () => {
    const onOpen = vi.fn(), onToggle = vi.fn(), onEnter = vi.fn();
    const { rerender } = render(<SelectTile className="x" label="Foto" selecting={false} selected={false} onOpen={onOpen} onToggle={onToggle} onEnter={onEnter}>a</SelectTile>);
    fireEvent.click(screen.getByRole("button", { name: "Foto" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    rerender(<SelectTile className="x" label="Foto" selecting selected onOpen={onOpen} onToggle={onToggle} onEnter={onEnter}>a</SelectTile>);
    fireEvent.click(screen.getByRole("button", { name: "Foto" }), { shiftKey: true });
    expect(onToggle).toHaveBeenCalledWith(true);
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Foto" }).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("the menu", () => {
  it("selects what shows, and clears", () => {
    const { slot } = ui();
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    fireEvent.click(screen.getByRole("button", { name: "Menu pilihan" }));
    const menu = screen.getByRole("dialog", { name: "Pilihan" });
    expect(within(menu).getByText("6 foto di layar ini")).toBeTruthy();
    fireEvent.click(within(menu).getByRole("button", { name: /Pilih semua yang tampil/ }));
    expect(pressed()).toEqual(Array(6).fill("true"));
    fireEvent.click(screen.getByRole("button", { name: "Menu pilihan" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Pilihan" })).getByRole("button", { name: /Kosongkan pilihan/ }));
    expect(pressed()).toEqual(Array(6).fill("false"));
  });

  it("selects everything in Fotoku through the light id list, page after page, without loading the grid's pages", async () => {
    const id = (n: number) => `00000000-0000-4000-8b00-${String(n).padStart(12, "0")}`;
    handler = url => {
      if (url === mainWamApi.ownPhotoIds()) return { items: [0, 1, 2].map(n => ({ id: id(n), takenAt: "2027-01-05T03:00:00Z", bytes: null })), next: "s~2027-01-05T03:00:00+00:00~" + id(2), total: 5, migrated: true } satisfies IdPage;
      if (url === mainWamApi.ownPhotoIds("s~2027-01-05T03:00:00+00:00~" + id(2))) return { items: [3, 4].map(n => ({ id: id(n), takenAt: "2027-01-05T03:01:00Z", bytes: null })), next: null, total: null, migrated: true } satisfies IdPage;
      return {};
    };
    const { slot } = ui({ own: { ...own, total: 5 } });
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    fireEvent.click(screen.getByRole("button", { name: "Menu pilihan" }));
    const menu = screen.getByRole("dialog", { name: "Pilihan" });
    expect(within(menu).getByText("5 foto")).toBeTruthy();
    fireEvent.click(within(menu).getByRole("button", { name: /Pilih semua di Fotoku/ }));
    await waitFor(() => expect(within(screen.getByRole("group", { name: "Pilihan foto" })).getByText("5 dipilih")).toBeTruthy());
    expect(request.mock.calls.map(call => call[0])).toEqual([mainWamApi.ownPhotoIds(), mainWamApi.ownPhotoIds("s~2027-01-05T03:00:00+00:00~" + id(2))]);
    // Only the light lists were asked for: not one page of the grid.
    expect(request.mock.calls.some(call => String(call[0]).includes("lihat=saya"))).toBe(false);
  });

  it("says so calmly when the list could not be read, and nothing is selected", async () => {
    request.mockImplementationOnce(async () => { throw new Error("offline"); });
    const { slot } = ui();
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    fireEvent.click(screen.getByRole("button", { name: "Menu pilihan" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Pilihan" })).getByRole("button", { name: /Pilih semua di Fotoku/ }));
    expect((await screen.findByText("Daftar foto belum bisa diambil. Coba lagi.")).getAttribute("role")).toBe("alert");
    expect(pressed()).toEqual(Array(6).fill("false"));
  });
});

describe("downloading a selection", () => {
  it("makes a ZIP of the selected photos: date-named, oldest first, one flat folder, each entry with its capture time, saved as WAM-2026_Fotoku.zip", async () => {
    const { demo, saved, fetched } = fakeDownload();
    const { slot } = ui({ own: realOwn, download: demo });
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    const list = tiles();
    fireEvent.click(list[0]); fireEvent.click(list[2]); fireEvent.click(list[3]);
    fireEvent.click(within(screen.getByRole("group", { name: "Pilihan foto" })).getByRole("button", { name: "Unduh" }));
    // The sheet opens at once.
    expect(screen.getByRole("dialog", { name: "Unduh foto" })).toBeTruthy();
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0].name).toBe("WAM-2026_Fotoku.zip");
    const files = await readUnzip(saved[0].blob);
    const names = Object.keys(files);
    expect(names).toHaveLength(3);
    expect(names.every(name => /^wam-2026_\d{8}-\d{6}_00[123]\.jpg$/.test(name) && !name.includes("/"))).toBe(true);
    expect([...names].sort()).toEqual(names); // the names sort by time
    expect(fetched.sort()).toEqual([0, 2, 3].map(index => mainWamApi.photoDownload(sampleGalleryMine[index].id)).sort());
    await waitFor(() => expect(within(screen.getByRole("dialog", { name: "Unduh foto" })).getByText("Tersimpan")).toBeTruthy());
    expect(within(screen.getByRole("dialog", { name: "Unduh foto" })).getByText(/3 foto dalam 1 berkas ZIP/)).toBeTruthy();
    fireEvent.click(within(screen.getByRole("dialog", { name: "Unduh foto" })).getByRole("button", { name: "Selesai" }));
    expect(screen.queryByRole("dialog", { name: "Unduh foto" })).toBeNull();
  });

  it("one selected photo is the existing Simpan foto: its bytes, its capture time inside it, named by that time", async () => {
    const blobs: Blob[] = [];
    Object.defineProperty(URL, "createObjectURL", { configurable: true, writable: true, value: (blob: Blob) => { blobs.push(blob); return "blob:single"; } });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, writable: true, value: () => undefined });
    const clicked: { href: string; download: string }[] = [];
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { clicked.push({ href: this.getAttribute("href")!, download: this.download }); });
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xdb, 0x00, 0x04, 0x01, 0x02, 0xff, 0xda, 0x00, 0x04, 0x00, 0x00, 0x11, 0x22, 0x33, 0xff, 0xd9]);
    const fetched: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => { fetched.push(url); return new Response(jpeg); }));
    // A real (not sample) photo: its large copy comes from the file route.
    const real = { ...sampleGalleryMine[0], takenAt: "2027-01-06T03:02:15Z", src: { kecil: "https://r2.example/k.jpg", besar: "https://r2.example/b.jpg" } };
    const { slot } = ui({ own: { ...own, items: [real, ...sampleGalleryMine.slice(1)] }, demo: true });
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    fireEvent.click(tiles()[0]);
    fireEvent.click(within(screen.getByRole("group", { name: "Pilihan foto" })).getByRole("button", { name: "Simpan foto" }));
    await waitFor(() => expect(clicked).toHaveLength(1));
    expect(fetched).toEqual([mainWamApi.photoDownload(real.id)]);
    expect(clicked[0].download).toBe("wam-2026_20270106-100215.jpg");
    expect(blobs).toHaveLength(1);
    click.mockRestore();
  });

  it("Unduh semua counts honestly, opens the sheet at once with a skeleton while the ids are read, then makes 3 parts of 85 photos named bagian-N-dari-3", async () => {
    const id = (n: number) => `00000000-0000-4000-8b00-${String(n).padStart(12, "0")}`;
    let release: (page: IdPage) => void = () => undefined;
    request.mockImplementationOnce(() => new Promise(resolve => { release = page => resolve({ data: page, message: "" }); }) as never);
    const { demo, saved, fetched } = fakeDownload();
    ui({ own: { ...own, total: 85 }, download: demo });
    fireEvent.click(screen.getByRole("button", { name: "Unduh semua (85 foto)" }));
    const sheet = screen.getByRole("dialog", { name: "Unduh foto" });
    expect(within(sheet).getByText("Menghitung foto…")).toBeTruthy();
    expect(within(sheet).getByRole("button", { name: "Batalkan" })).toBeTruthy();
    expect(request).toHaveBeenCalledWith(mainWamApi.ownPhotoIds());
    release({ items: Array.from({ length: 85 }, (_, n) => ({ id: id(n), takenAt: new Date(Date.UTC(2027, 0, 5, 1, 0, n)).toISOString(), bytes: null })), next: null, total: 85, migrated: true });
    await waitFor(() => expect(saved).toHaveLength(3));
    expect(saved.map(file => file.name)).toEqual([1, 2, 3].map(n => `WAM-2026_Fotoku_bagian-${n}-dari-3.zip`));
    expect(fetched).toHaveLength(85);
    expect(fetched[0]).toBe(mainWamApi.photoDownload(id(0)));
    expect(Object.keys(await readUnzip(saved[2].blob))[0]).toBe("wam-2026_20270105-080120_081.jpg");
    await waitFor(() => expect(within(screen.getByRole("dialog", { name: "Unduh foto" })).getByText("Semua bagian tersimpan")).toBeTruthy());
  });
});

describe("the download sheet", () => {
  const manyIds = (count: number): IdPage => ({ items: Array.from({ length: count }, (_, n) => ({ id: `00000000-0000-4000-8b00-${String(n).padStart(12, "0")}`, takenAt: new Date(Date.UTC(2027, 0, 5, 1, 0, n)).toISOString(), bytes: null })), next: null, total: count, migrated: true });

  it("says which part it is on, with a bar, the parts' states in words, and Batalkan, which stops it and says so", async () => {
    const hold: (() => void)[] = [];
    const { demo, saved } = fakeDownload({ fetchBytes: () => new Promise(resolve => { hold.push(() => resolve(new Uint8Array([1]))); }) });
    handler = () => manyIds(100);
    ui({ own: { ...own, total: 100 }, download: demo });
    fireEvent.click(screen.getByRole("button", { name: "Unduh semua (100 foto)" }));
    const sheet = await screen.findByRole("dialog", { name: "Unduh foto" });
    await within(sheet).findByText("Menyiapkan bagian 1 dari 3 · 40 foto");
    expect(within(sheet).getByRole("progressbar", { name: "Kemajuan unduhan" })).toBeTruthy();
    expect(within(sheet).getByText("100 foto · sekitar 59 MB")).toBeTruthy();
    const parts = within(within(sheet).getByRole("list", { name: "Bagian ZIP" })).getAllByRole("listitem");
    expect(parts.map(part => part.textContent)).toEqual(["Bagian 1 · 40 fotoMenyiapkan", "Bagian 2 · 40 fotoMenunggu", "Bagian 3 · 20 fotoMenunggu"]);
    fireEvent.click(within(sheet).getByRole("button", { name: "Batalkan" }));
    expect(await within(screen.getByRole("dialog", { name: "Unduh foto" })).findByText("Unduhan dibatalkan")).toBeTruthy();
    expect(within(screen.getByRole("dialog", { name: "Unduh foto" })).getByText("Belum ada yang tersimpan.")).toBeTruthy();
    hold.forEach(release => release());
    await new Promise(resolve => setTimeout(resolve, 20));
    expect(saved).toEqual([]);
  });

  it("is locked while it works (Escape and the scrim do not close it) and the way out is Batalkan", async () => {
    const { demo } = fakeDownload({ fetchBytes: () => new Promise(() => undefined) });
    handler = () => manyIds(5);
    ui({ download: demo });
    fireEvent.click(screen.getByRole("button", { name: /^Unduh semua/ }));
    const sheet = await screen.findByRole("dialog", { name: "Unduh foto" });
    await within(sheet).findByText(/^Menyiapkan ZIP/);
    fireEvent.keyDown(sheet, { key: "Escape" });
    fireEvent(sheet, new Event("cancel", { cancelable: true }));
    expect(screen.getByRole("dialog", { name: "Unduh foto" })).toBeTruthy();
  });

  it("stops on a part that fails with a calm message and a retry for that part only", async () => {
    let failing = true;
    const { demo, saved } = fakeDownload({ fetchBytes: async item => { if (failing && item.id.endsWith("0045")) throw new DownloadFailure("server", "503"); return new Uint8Array([1, 2]); } });
    handler = () => manyIds(100);
    ui({ own: { ...own, total: 100 }, download: demo });
    fireEvent.click(screen.getByRole("button", { name: "Unduh semua (100 foto)" }));
    const sheet = await screen.findByRole("dialog", { name: "Unduh foto" });
    expect(await within(sheet).findByText("Server sedang sibuk. Coba lagi bagian 2 sebentar lagi.")).toBeTruthy();
    expect(saved).toHaveLength(1);
    const parts = within(within(sheet).getByRole("list", { name: "Bagian ZIP" })).getAllByRole("listitem").map(part => part.textContent);
    expect(parts).toEqual(["Bagian 1 · 40 fotoTersimpan", "Bagian 2 · 40 fotoBelum selesai", "Bagian 3 · 20 fotoMenunggu"]);
    failing = false;
    fireEvent.click(within(sheet).getByRole("button", { name: "Coba lagi bagian 2" }));
    await waitFor(() => expect(saved).toHaveLength(3));
    expect(saved.map(file => file.name)).toEqual([1, 2, 3].map(n => `WAM-2026_Fotoku_bagian-${n}-dari-3.zip`));
  });

  it("words a lost connection as 'Tidak ada sambungan' and does not blame the photos", async () => {
    const { demo } = fakeDownload({ fetchBytes: async () => { throw new DownloadFailure("offline"); } });
    handler = () => manyIds(3);
    ui({ download: demo });
    fireEvent.click(screen.getByRole("button", { name: /^Unduh semua/ }));
    expect(await screen.findByText("Tidak ada sambungan. Bagian 1 belum selesai. Sambungkan lagi, lalu coba lagi bagian itu.")).toBeTruthy();
  });

  it("is a calm failure when the id list cannot be read, with a way out", async () => {
    request.mockImplementationOnce(async () => { throw Object.assign(new Error("x"), { name: "PraWamApiError" }); });
    const { demo } = fakeDownload();
    ui({ download: demo });
    fireEvent.click(screen.getByRole("button", { name: /^Unduh semua/ }));
    const sheet = await screen.findByRole("dialog", { name: "Unduh foto" });
    expect(await within(sheet).findByText("Daftar foto belum bisa diambil karena tidak ada sambungan. Coba lagi saat tersambung.")).toBeTruthy();
    // The sheet's own ✕ and the footer's Tutup both close it once nothing is running.
    fireEvent.click(within(sheet).getAllByRole("button", { name: "Tutup" }).find(button => button.textContent === "Tutup")!);
    expect(screen.queryByRole("dialog", { name: "Unduh foto" })).toBeNull();
  });

  it("on an iPhone's way (ketuk) holds each part for the tap, shares it, and waits for Lanjut before the next", async () => {
    const { demo, shared, fetched } = fakeDownload({ mode: "ketuk" });
    handler = () => manyIds(60);
    ui({ own: { ...own, total: 60 }, download: demo });
    fireEvent.click(screen.getByRole("button", { name: "Unduh semua (60 foto)" }));
    const sheet = await screen.findByRole("dialog", { name: "Unduh foto" });
    fireEvent.click(await within(sheet).findByRole("button", { name: "Simpan bagian 1 dari 2" }));
    expect(within(sheet).queryByText("Biarkan layar ini terbuka sampai selesai.")).toBeNull();
    await waitFor(() => expect(shared).toHaveLength(1));
    expect(shared[0].name).toBe("WAM-2026_Fotoku_bagian-1-dari-2.zip");
    const next = await within(sheet).findByRole("button", { name: "Lanjut ke bagian berikutnya" });
    expect(fetched).toHaveLength(40);
    fireEvent.click(next);
    fireEvent.click(await within(sheet).findByRole("button", { name: "Simpan bagian 2 dari 2" }));
    await waitFor(() => expect(shared).toHaveLength(2));
    expect(await within(screen.getByRole("dialog", { name: "Unduh foto" })).findByText("Semua bagian tersimpan")).toBeTruthy();
  });

  it("speaks English with the English words for the same states", async () => {
    const { demo, saved } = fakeDownload();
    const { slot } = ui({ download: demo }, "en");
    fireEvent.click(slot.getByRole("button", { name: "Select" }));
    expect(screen.getByText("Tap photos to select them")).toBeTruthy();
    fireEvent.click(tiles("Your photos")[0]);
    fireEvent.click(tiles("Your photos")[1]);
    const bar = screen.getByRole("group", { name: "Photo selection" });
    expect(within(bar).getByText("2 selected")).toBeTruthy();
    fireEvent.click(within(bar).getByRole("button", { name: "Download" }));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(await within(screen.getByRole("dialog", { name: "Download photos" })).findByText("Saved")).toBeTruthy();
    expect(slot.queryByRole("button", { name: "Cancel" })).toBeTruthy();
  });
});

describe("select mode in Ditandai", () => {
  it("works the same: toggle, select what shows, everything through the tagged id list, the ZIP is called Ditandai", async () => {
    const id = (n: number) => `00000000-0000-4000-8c00-${String(n).padStart(12, "0")}`;
    handler = url => (url === mainWamApi.taggedPhotoIds() ? { items: [0, 1, 2, 3, 4, 5, 6].map(n => ({ id: id(n), takenAt: "2027-01-05T04:00:00Z", bytes: null })), next: null, total: 7, migrated: true } satisfies IdPage : {});
    const { demo, saved, fetched } = fakeDownload();
    const { slot } = ui({ tab: "ditandai", download: demo, tagged: { ...tagged, total: 7 } });
    expect(screen.getByRole("button", { name: "Unduh semua (7 foto)" })).toBeTruthy();
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    fireEvent.click(tiles("Foto yang menandaimu")[0]);
    expect(tiles("Foto yang menandaimu")[0].getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Menu pilihan" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Pilihan" })).getByRole("button", { name: /Kosongkan pilihan/ }));
    fireEvent.click(screen.getByRole("button", { name: "Menu pilihan" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Pilihan" })).getByRole("button", { name: /Pilih semua di Ditandai/ }));
    await waitFor(() => expect(within(screen.getByRole("group", { name: "Pilihan foto" })).getByText("7 dipilih")).toBeTruthy());
    expect(request).toHaveBeenCalledWith(mainWamApi.taggedPhotoIds());
    fireEvent.click(within(screen.getByRole("group", { name: "Pilihan foto" })).getByRole("button", { name: "Unduh" }));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0].name).toBe("WAM-2026_Ditandai.zip");
    expect(fetched).toHaveLength(7);
  });
});

describe("select mode in the Fotografer tab", () => {
  const album = sampleAlbums[3]; // Pemaparan departemen, Rina Lensa, 124 photos
  const pages = sampleAlbumPages();
  const answers = (url: string): unknown => {
    if (url === mainWamApi.photographerAlbums) return { albums: sampleAlbums, migrated: true };
    if (url === mainWamApi.photographerAlbum(album.id)) return { items: pages[album.id].items, next: null, total: 124, migrated: true };
    if (url === mainWamApi.photographerAlbumIds(album.id)) {
      return { items: Array.from({ length: 124 }, (_, n) => ({ id: `00000000-0000-4000-8f02-${String(n).padStart(12, "0")}`, takenAt: new Date(Date.UTC(2027, 0, 5, 1, 0, n * 30)).toISOString(), bytes: 1_500_000 })), next: null, total: 124, migrated: true } satisfies IdPage;
    }
    return {};
  };

  it("an album downloads from the album list's own button, in parts of 40, named for the album and its photographer", async () => {
    handler = answers;
    const { demo, saved, fetched } = fakeDownload();
    ui({ tab: "fotografer", download: demo });
    fireEvent.click(await screen.findByRole("button", { name: "Unduh semua foto di Pemaparan departemen, 124 foto" }));
    await waitFor(() => expect(saved).toHaveLength(4));
    expect(saved.map(file => file.name)).toEqual([1, 2, 3, 4].map(n => `WAM-2026_Pemaparan-departemen-Rina-Lensa_bagian-${n}-dari-4.zip`));
    expect(request).toHaveBeenCalledWith(mainWamApi.photographerAlbumIds(album.id));
    expect(fetched).toHaveLength(124);
    expect(fetched[0]).toBe(mainWamApi.photographerDownload("00000000-0000-4000-8f02-000000000000"));
    const sizes = await Promise.all(saved.map(async file => Object.keys(await readUnzip(file.blob)).length));
    expect(sizes).toEqual([40, 40, 40, 4]);
  });

  it("inside an album: Pilih, tiles toggle, 'Pilih semua di album ini' reads the album's id list, 'Unduh semua (124 foto)' says the whole count", async () => {
    handler = answers;
    const { demo, saved } = fakeDownload();
    const { slot } = ui({ tab: "fotografer", album: album.id, download: demo });
    const grid = await screen.findByRole("list", { name: "Foto di album Pemaparan departemen" });
    expect(screen.getByRole("button", { name: "Unduh semua (124 foto)" })).toBeTruthy();
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    expect(within(grid).getAllByRole("button").every(tile => tile.getAttribute("aria-pressed") === "false")).toBe(true);
    fireEvent.click(within(grid).getAllByRole("button")[0]);
    fireEvent.click(screen.getByRole("button", { name: "Menu pilihan" }));
    const menu = screen.getByRole("dialog", { name: "Pilihan" });
    expect(within(menu).getByText("124 foto")).toBeTruthy();
    fireEvent.click(within(menu).getByRole("button", { name: /Pilih semua di album ini/ }));
    await waitFor(() => expect(within(screen.getByRole("group", { name: "Pilihan foto" })).getByText("125 dipilih")).toBeTruthy());
    // The photo picked from the grid is not one of the ids (sample ids differ): they add up, nothing is dropped or doubled.
    fireEvent.click(within(screen.getByRole("group", { name: "Pilihan foto" })).getByRole("button", { name: "Unduh" }));
    await waitFor(() => expect(saved).toHaveLength(4));
    expect(saved[0].name).toBe("WAM-2026_Pemaparan-departemen-Rina-Lensa_bagian-1-dari-4.zip");
  });

  it("is not offered for an album with no photo (nothing to select or download)", async () => {
    handler = url => (url === mainWamApi.photographerAlbums ? { albums: sampleAlbums, migrated: true } : { items: [], next: null, total: 0, migrated: true });
    const { slot } = ui({ tab: "fotografer", album: sampleAlbums[5].id });
    await screen.findByText("Belum ada foto dari fotografer");
    expect(slot.queryByRole("button", { name: "Pilih" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Unduh semua \(/ })).toBeNull();
  });
});

describe("accessibility", () => {
  const clean = async () => {
    const result = await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    return result.violations.map(violation => `${violation.id}: ${violation.nodes.map(node => node.target.join(" ")).join(" | ")}`);
  };

  it("axe finds nothing wrong in select mode (tiles are pressed buttons with names, the bar is a labelled group), in both languages", async () => {
    for (const lang of ["id", "en"] as const) {
      const { slot, unmount } = ui({}, lang);
      fireEvent.click(slot.getByRole("button", { name: lang === "id" ? "Pilih" : "Select" }));
      fireEvent.click(tiles(lang === "id" ? "Fotomu" : "Your photos")[0]);
      expect(await clean(), lang).toEqual([]);
      unmount();
      document.body.innerHTML = "";
    }
  });

  it("axe finds nothing wrong with the menu, Tentang unduhan and the download sheet open", async () => {
    const { demo } = fakeDownload({ fetchBytes: () => new Promise(() => undefined) });
    handler = () => ({ items: Array.from({ length: 85 }, (_, n) => ({ id: `00000000-0000-4000-8b00-${String(n).padStart(12, "0")}`, takenAt: new Date(Date.UTC(2027, 0, 5, 1, 0, n)).toISOString(), bytes: null })), next: null, total: 85, migrated: true });
    const { slot } = ui({ own: { ...own, total: 85 }, download: demo });
    fireEvent.click(slot.getByRole("button", { name: "Pilih" }));
    fireEvent.click(screen.getByRole("button", { name: "Menu pilihan" }));
    expect(await clean()).toEqual([]);
    fireEvent.click(within(screen.getByRole("dialog", { name: "Pilihan" })).getByRole("button", { name: "Tutup" }));
    fireEvent.click(slot.getByRole("button", { name: "Tentang unduhan" }));
    expect(await clean()).toEqual([]);
    fireEvent.click(within(screen.getByRole("dialog", { name: "Tentang unduhan" })).getByRole("button", { name: "Tutup" }));
    fireEvent.click(slot.getByRole("button", { name: "Batal" }));
    fireEvent.click(screen.getByRole("button", { name: "Unduh semua (85 foto)" }));
    await within(await screen.findByRole("dialog", { name: "Unduh foto" })).findByText("Menyiapkan bagian 1 dari 3 · 40 foto");
    expect(await clean()).toEqual([]);
  });
});

