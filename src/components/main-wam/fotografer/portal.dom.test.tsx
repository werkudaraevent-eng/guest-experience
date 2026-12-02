import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import axe from "axe-core";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { sampleOwnCounts, sampleOwnPhotos, samplePortalState, sampleQueue } from "@/lib/main-wam/fotografer/sample";
import { photographerPortalApi } from "@/lib/routes";
import { LangProvider } from "@/components/main-wam/i18n";

/*
 * The photographers' portal: choose an album, drop or pick photos, watch them go, retry what failed, see and delete one's own photos,
 * and every state of it (loading, failed, empty, storage not ready), in both languages, with no accessibility violation.
 */

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn(), refresh: vi.fn() }), usePathname: () => "/fotografer/x" }));
let own: { status: number; data: unknown } = { status: 200, data: { items: [], next: null, total: 0, migrated: true, counts: [] } };
const json = vi.fn(async (url: string, init?: RequestInit) => { void init; void url; return { ...own, message: "" }; });
vi.mock("./upload/api", () => ({ portalJson: (url: string, init?: RequestInit) => json(url, init), portalNetwork: () => ({ start: vi.fn(), confirm: vi.fn(), put: vi.fn() }) }));

const { Portal } = await import("./Portal");

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  window.matchMedia = window.matchMedia ?? ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as never;
});
beforeEach(() => { json.mockClear(); own = { status: 200, data: { items: [], next: null, total: 0, migrated: true, counts: [] } }; localStorage.clear(); });
afterEach(() => cleanup());

const LINK = `fg_${"A".repeat(43)}`;
const ui = (props: Partial<Parameters<typeof Portal>[0]> = {}, lang: "id" | "en" = "id") => render(<LangProvider lang={lang}><Portal link={LINK} state={samplePortalState(lang)} {...props} /></LangProvider>);
const photo = (index = 0) => new File([new Uint8Array(2000 + index)], `IMG_${index}.jpg`, { type: "image/jpeg", lastModified: 1_800_000_000_000 + index });

describe("the page", () => {
  it("greets the photographer by name and studio, says where photos go and what size they are, and that the link is one person's", () => {
    ui({ demo: { photos: [], counts: [] } });
    expect(screen.getByRole("heading", { level: 1, name: "Halo, Rina Lensa" })).toBeTruthy();
    expect(screen.getByText("Studio Aksara")).toBeTruthy();
    expect(screen.getByText(/tab Fotografer/)).toBeTruthy();
    expect(screen.getByText(/2\.560 px/)).toBeTruthy();
    expect(screen.getByText(/Berkas aslinya tidak disimpan/)).toBeTruthy();
    expect(screen.getByText(/Satu tautan, satu fotografer/)).toBeTruthy();
    expect(screen.getByText("Tautan ini berlaku sampai Jum, 8 Jan.")).toBeTruthy();
  });

  it("starts on the session running now, and the picker lists Umum, the days and their sessions", () => {
    ui({ demo: { photos: [], counts: [] } });
    expect(screen.getByText("Pemaparan departemen")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Ganti/ }));
    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getByRole("button", { name: /^Umum/ })).toBeTruthy();
    expect(within(sheet).getAllByRole("button", { name: /^Seluruh hari/ })).toHaveLength(4);
    expect(within(sheet).getByRole("button", { name: /Pemaparan departemen/ }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(sheet).getByRole("button", { name: /Team building/ }));
    expect(screen.queryByRole("dialog")?.hasAttribute("open") ?? false).toBe(false);
    expect(screen.getAllByText("Team building").length).toBeGreaterThan(0);
  });

  it("remembers the album last chosen on this device (when no session is running)", async () => {
    localStorage.setItem(`mw-fotografer-album:${LINK.slice(-10)}`, "hari:2027-01-06");
    ui({ state: samplePortalState("id", { suggested: "umum" }) });
    await waitFor(() => expect(screen.getByText(/Sel, 5 Jan · Semua sesi hari itu|Rab, 6 Jan · Semua sesi hari itu/)).toBeTruthy());
    expect(screen.getByText("Rab, 6 Jan · Semua sesi hari itu")).toBeTruthy();
  });

  it("offers photos and a whole folder, and says what is accepted", () => {
    ui({ demo: { photos: [], counts: [] } });
    expect(screen.getByRole("button", { name: "Pilih foto" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pilih folder" })).toBeTruthy();
    expect((screen.getByTestId("pick-files") as HTMLInputElement).multiple).toBe(true);
    expect(screen.getByTestId("pick-folder").hasAttribute("webkitdirectory")).toBe(true);
    expect(screen.getByText(/JPEG, PNG, WebP, atau HEIC/)).toBeTruthy();
    expect(screen.getByText(/Terputus atau halaman dimuat ulang\?/)).toBeTruthy();
  });

  it("is English when the language is", () => {
    ui({ demo: { photos: [], counts: [] } }, "en");
    expect(screen.getByRole("heading", { level: 1, name: "Hello, Rina Lensa" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Choose photos" })).toBeTruthy();
    expect(screen.getByText(/never stored|are not stored/)).toBeTruthy();
  });

  it("warns when storage is not ready, instead of letting uploads fail one by one", () => {
    ui({ state: samplePortalState("id", { storageReady: false }), demo: { photos: [], counts: [] } });
    expect(screen.getByText("Penyimpanan belum siap")).toBeTruthy();
  });
});

describe("the queue", () => {
  it("shows how far it is, what is in flight, and how many failed or wait; failed first", () => {
    ui({ demo: { items: sampleQueue("antrean"), photos: [], counts: [] } });
    expect(screen.getByText("Sedang mengirim")).toBeTruthy();
    expect(screen.getByText("31 dari 59")).toBeTruthy();
    expect(screen.getByText(/31 terkirim · 0 dilewati · 1 gagal · 27 menunggu/)).toBeTruthy();
    const list = within(screen.getByRole("list", { name: "Antrean pengiriman" }));
    expect(list.getAllByRole("listitem")[0].textContent).toContain("Gagal · Tidak ada sinyal.");
    expect(list.getByText("Mengirim 82%")).toBeTruthy();
    expect(screen.getByText("27 lagi")).toBeTruthy();
    expect(list.getAllByRole("progressbar").length).toBe(3);
  });

  it("lists only the first 40 and says how many more there are (hundreds of photos stay light)", () => {
    ui({ demo: { items: sampleQueue("banyak"), photos: [], counts: [] } });
    expect(within(screen.getByRole("list", { name: "Antrean pengiriman" })).getAllByRole("listitem").length).toBe(40);
    expect(screen.getByText(/Dan \d+ foto lain di antrean\./)).toBeTruthy();
  });

  it("offers 'Coba lagi' for each failed photo, with the reason in plain words, and for all of them", () => {
    ui({ demo: { items: sampleQueue("gagal"), photos: [], counts: [] } });
    expect(screen.getByText("Ada yang gagal")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Coba lagi semua yang gagal (3)" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Coba lagi" })).toHaveLength(3);
    expect(screen.getByText(/Foto terlalu besar\. Kecilkan fotonya lalu coba lagi\./)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Hapus dari daftar" })).toHaveLength(3);
  });

  it("says when everything is sent, and counts what was passed over", () => {
    ui({ demo: { items: sampleQueue("selesai"), photos: [], counts: [] } });
    expect(screen.getByText("Selesai dikirim")).toBeTruthy();
    expect(screen.getByText(/32 terkirim · 4 dilewati · 0 gagal · 0 menunggu/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Bersihkan yang selesai" })).toBeTruthy();
  });

  it("sends picked photos (a pretend upload in the preview): they go through the steps and are counted as sent", async () => {
    ui({ demo: { fake: true, photos: [], counts: [] } });
    fireEvent.change(screen.getByTestId("pick-files"), { target: { files: [photo(0), photo(1), photo(2)] } });
    expect(await screen.findByText("3 foto masuk antrean.")).toBeTruthy();
    await waitFor(() => expect(screen.getByText("Selesai dikirim")).toBeTruthy(), { timeout: 15_000 });
    expect(screen.getByText(/3 terkirim/)).toBeTruthy();
    // The same photos picked again: nothing is sent twice.
    fireEvent.change(screen.getByTestId("pick-files"), { target: { files: [photo(0), photo(5)] } });
    expect(await screen.findByText(/1 foto masuk antrean, 1 dilewati/)).toBeTruthy();
  }, 25_000);

  it("leaves a folder's other files out (a .DS_Store, a text file) and says so when nothing is a photo", async () => {
    ui({ demo: { fake: true, photos: [], counts: [] } });
    fireEvent.change(screen.getByTestId("pick-folder"), { target: { files: [new File(["x"], ".DS_Store"), new File(["x"], "catatan.txt", { type: "text/plain" })] } });
    expect(await screen.findByText(/Tidak ada foto di pilihan itu/)).toBeTruthy();
    expect(screen.queryByText("Sedang mengirim")).toBeNull();
  });
});

describe("the photographer's own photos", () => {
  it("shows a skeleton while they load, a calm failure with a retry, and the empty state", async () => {
    ui({ demo: { loading: true } });
    expect(screen.getByText("Fotomu yang sudah terkirim")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Foto yang sudah kamu kirim" })).toBeNull();
    cleanup();
    ui({ demo: { failed: true } });
    expect(screen.getByText("Daftar belum termuat")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Coba lagi" })).toBeTruthy();
    cleanup();
    ui({ demo: { photos: [], counts: [] } });
    expect(screen.getByText("Belum ada foto terkirim")).toBeTruthy();
  });

  it("loads from the API, with counts per album as filter chips", async () => {
    own = { status: 200, data: { items: sampleOwnPhotos(6), next: null, total: 222, migrated: true, counts: sampleOwnCounts } };
    ui();
    expect(await screen.findByRole("list", { name: "Foto yang sudah kamu kirim" })).toBeTruthy();
    expect(screen.getByText("222 foto")).toBeTruthy();
    expect(screen.getByRole("radiogroup", { name: "Saring menurut album" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Team building (86)" })).toBeTruthy();
    expect(json).toHaveBeenCalledWith(photographerPortalApi.photos(LINK, {}), undefined);
    fireEvent.click(screen.getByRole("radio", { name: "Umum (12)" }));
    await waitFor(() => expect(json).toHaveBeenCalledWith(photographerPortalApi.photos(LINK, { album: "umum" }), undefined));
  });

  it("says the list waits for the migration (and nothing breaks)", async () => {
    own = { status: 200, data: { items: [], next: null, total: 0, migrated: false, counts: [] } };
    ui();
    expect(await screen.findByText("Daftar fotomu bisa dilihat setelah sistem diperbarui.")).toBeTruthy();
  });

  it("deletes one of its own after asking, then the photo is gone from the grid", async () => {
    own = { status: 200, data: { items: sampleOwnPhotos(4), next: null, total: 4, migrated: true, counts: sampleOwnCounts } };
    ui();
    const grid = await screen.findByRole("list", { name: "Foto yang sudah kamu kirim" });
    const target = sampleOwnPhotos(4)[1];
    fireEvent.click(within(grid).getAllByRole("button")[1]);
    expect(screen.getByRole("img", { name: "Foto yang sudah kamu kirim" })).toBeTruthy();
    json.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Hapus foto" }));
    expect(screen.getByText("Hapus foto ini?")).toBeTruthy();
    // Nothing is sent until it is confirmed.
    expect(json).not.toHaveBeenCalledWith(photographerPortalApi.photo(LINK, target.id), expect.anything());
    const dialog = screen.getByRole("alertdialog");
    // From now on the server's list is without it (the page asks again once the delete is done).
    own = { status: 200, data: { items: sampleOwnPhotos(4).filter(item => item.id !== target.id), next: null, total: 3, migrated: true, counts: sampleOwnCounts } };
    fireEvent.click(within(dialog).getByRole("button", { name: "Hapus foto" }));
    await waitFor(() => expect(json).toHaveBeenCalledWith(photographerPortalApi.photo(LINK, target.id), { method: "DELETE" }));
    await waitFor(() => expect(within(screen.getByRole("list", { name: "Foto yang sudah kamu kirim" })).getAllByRole("button")).toHaveLength(3));
  });

  it("keeps the photo and says so when the delete failed", async () => {
    own = { status: 200, data: { items: sampleOwnPhotos(3), next: null, total: 3, migrated: true, counts: sampleOwnCounts } };
    ui();
    const grid = await screen.findByRole("list", { name: "Foto yang sudah kamu kirim" });
    fireEvent.click(within(grid).getAllByRole("button")[0]);
    fireEvent.click(screen.getByRole("button", { name: "Hapus foto" }));
    own = { status: 503, data: null };
    const dialog = screen.getByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Hapus foto" }));
    expect(await screen.findByText("Foto belum terhapus. Coba lagi.")).toBeTruthy();
    expect(within(screen.getByRole("list", { name: "Foto yang sudah kamu kirim" })).getAllByRole("button")).toHaveLength(3);
  });
});

describe("accessibility", () => {
  const violations = async () => (await axe.run(document.body, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } })).violations.map(item => `${item.id}: ${item.nodes.map(node => node.html.slice(0, 120)).join(" | ")}`);

  it("has no violation with a queue, failures and the photos, in Indonesian and English", async () => {
    ui({ demo: { items: sampleQueue("gagal"), photos: sampleOwnPhotos(6), counts: sampleOwnCounts } });
    expect(await violations()).toEqual([]);
    cleanup();
    ui({ demo: { items: sampleQueue("antrean"), photos: sampleOwnPhotos(6), counts: sampleOwnCounts } }, "en");
    expect(await violations()).toEqual([]);
  });
});
