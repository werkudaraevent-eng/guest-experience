import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { sampleAlbumPages, sampleAlbums, samplePhotos, sampleTeamAlbums } from "@/lib/main-wam/fotografer/sample";
import { mainWamApi } from "@/lib/routes";
import { LangProvider } from "@/components/main-wam/i18n";
import { ToastProvider } from "@/components/main-wam/ui";

/*
 * Galeri, tabs Fotografer and Tim WAM: every photo by day at once, a row of places to pick from, a grid of three, paged; the viewer saves the 2560 px file; the empty,
 * loading, offline and waiting-for-the-migration states; and the tab inside the Galeri keeps its place in the address.
 */

vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn(), back: vi.fn(), refresh: vi.fn() }), usePathname: () => "/wam2026/momen/galeri" }));
vi.mock("@/components/main-wam/momen/upload/QueueRunner", () => ({ MomenQueueRunner: () => null, useMomenQueue: () => ({ items: [] }) }));
let handler: (url: string) => unknown = () => ({ albums: [], migrated: true });
const request = vi.fn(async (url: string) => ({ data: handler(url), message: "" }));
vi.mock("@/components/pra-wam/api", () => ({ praWamRequest: (url: string) => request(url), errorText: (error: Error) => error.message || "Gagal." }));
vi.mock("@/components/main-wam/momen/saveFile", () => ({ saveFile: vi.fn() }));

const { PhotographerTab } = await import("./PhotographerTab");
type PhotographerDemo = NonNullable<Parameters<typeof PhotographerTab>[0]>["demo"] & object;
const { Gallery } = await import("@/components/main-wam/momen/Gallery");
const { saveFile } = await import("@/components/main-wam/momen/saveFile");

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
  window.matchMedia = window.matchMedia ?? ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as never;
});
beforeEach(() => { request.mockClear(); vi.mocked(saveFile).mockClear(); handler = () => ({ albums: [], migrated: true }); window.history.replaceState(null, "", "/wam2026/momen/galeri"); });
afterEach(() => cleanup());

const ui = (props: Parameters<typeof PhotographerTab>[0] = {}, lang: "id" | "en" = "id") => render(<LangProvider lang={lang}><ToastProvider><PhotographerTab {...props} /></ToastProvider></LangProvider>);
const pages = sampleAlbumPages();
const demo = (over: Partial<PhotographerDemo> = {}) => ({ demo: { status: "ok" as const, albums: sampleAlbums, pages, ...over } });
const strip = () => within(screen.getByRole("group", { name: /Pilih album|Choose an album/ }));
const pick = (title: string) => fireEvent.click(strip().getByRole("button", { name: new RegExp(`^${title}`) }));

describe("the photos, straight away", () => {
  it("show every album's photos under a heading for each day, newest first, with who took them; no list to open first", () => {
    ui(demo());
    expect(strip().getByRole("button", { name: /^Semua/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getAllByRole("heading", { level: 2 }).map(heading => heading.textContent)).toEqual(["Rab, 6 Jan", "Sel, 5 Jan"]);
    const all = sampleAlbums.reduce((sum, album) => sum + pages[album.id].items.length, 0);
    expect(within(screen.getByRole("list", { name: "Foto Rab, 6 Jan" })).getAllByRole("button").length + within(screen.getByRole("list", { name: "Foto Sel, 5 Jan" })).getAllByRole("button").length).toBe(all);
    expect(screen.getByText("Oleh Rina Lensa · Studio Aksara, Bimo Kamera")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Unduh semua (519 foto)" })).toBeTruthy();
  });

  it("the row has one place for a session, whoever took its photos: the newest day first, Umum last", () => {
    ui(demo());
    expect(strip().getAllByRole("button").map(button => button.textContent)).toEqual([
      "Semua519 foto", "Gala Dinner & AwardingRab, 6 Jan · 212 foto", "Seluruh hariRab, 6 Jan · 48 foto", "Team buildingSel, 5 Jan · 86 foto", "Pemaparan departemenSel, 5 Jan · 161 foto", "Umum12 foto",
    ]);
  });

  it("writes the whole-day and Umum places in the reader's language", () => {
    ui(demo(), "en");
    expect(strip().getByRole("button", { name: /^Whole day/ })).toBeTruthy();
    expect(strip().getByRole("button", { name: /^General/ })).toBeTruthy();
  });
});

describe("one place", () => {
  it("is picked in the row, and Semua leads back: there is no second way back", () => {
    ui(demo());
    pick("Pemaparan departemen");
    expect(strip().getByRole("button", { name: /^Pemaparan/ }).getAttribute("aria-pressed")).toBe("true");
    const grid = screen.getByRole("list", { name: "Foto di album Pemaparan departemen" });
    expect(within(grid).getAllByRole("button")).toHaveLength(pages[sampleAlbums[3].id].items.length + pages[sampleAlbums[4].id].items.length);
    expect(screen.getByRole("button", { name: "Unduh semua (161 foto)" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Semua album|Kembali/ })).toBeNull();
    pick("Semua");
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(2);
  });

  it("an album in the address opens its place, also the second photographer's; one that is gone opens Semua", () => {
    ui(demo({ open: sampleAlbums[4].id }));
    expect(strip().getByRole("button", { name: /^Pemaparan/ }).getAttribute("aria-pressed")).toBe("true");
    cleanup();
    ui(demo({ open: "00000000-0000-4000-8f01-000000000099" }));
    expect(strip().getByRole("button", { name: /^Semua/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("keeps its place in the address, and opens from it", () => {
    render(<LangProvider lang="id"><ToastProvider><Gallery tab="fotografer" own={{ items: [], next: null, total: 0, migrated: true }} tagged={{ items: [], next: null, total: 0, migrated: true }} sessions={[]} mozaik migrated nowIso="2027-01-05T03:00:00Z" demo
      photographers={{ status: "ok", albums: sampleAlbums, pages }} /></ToastProvider></LangProvider>);
    expect(screen.getByRole("radio", { name: "Fotografer" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: "Fotoku" }));
    expect(window.location.search).toBe("");
    fireEvent.click(screen.getByRole("radio", { name: "Fotografer" }));
    expect(window.location.search).toBe("?tab=fotografer");
  });

  it("shows a 'Muat lagi' while the album has more, and asks for the next page by its cursor", async () => {
    handler = url => (url === mainWamApi.photographerAlbums
      ? { albums: sampleAlbums, migrated: true }
      : url === mainWamApi.photographerAlbum(sampleAlbums[0].id)
        ? { items: samplePhotos(sampleAlbums[0], 60), next: "f~2027-01-06T02:00:00.000Z~00000000-0000-4000-8f02-000000000001", total: 212, migrated: true }
        : url === mainWamApi.photographerAlbum("fotografer")
          ? { items: samplePhotos(sampleAlbums[0], 3), next: null, total: 519, migrated: true }
          : { items: samplePhotos(sampleAlbums[0], 60, 60), next: null, total: null, migrated: true });
    ui();
    fireEvent.click(await screen.findByRole("button", { name: /^Gala Dinner/ }));
    expect(window.location.search).toBe(`?tab=fotografer&album=${sampleAlbums[0].id}`);
    const grid = await screen.findByRole("list", { name: /^Foto di album/ });
    expect(within(grid).getAllByRole("button")).toHaveLength(60);
    expect(screen.getByRole("button", { name: "Unduh semua (212 foto)" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Muat lagi" }));
    await waitFor(() => expect(within(screen.getByRole("list", { name: /^Foto di album/ })).getAllByRole("button")).toHaveLength(120));
    expect(request).toHaveBeenCalledWith(mainWamApi.photographerAlbum(sampleAlbums[0].id, "f~2027-01-06T02:00:00.000Z~00000000-0000-4000-8f02-000000000001"));
    expect(screen.queryByRole("button", { name: "Muat lagi" })).toBeNull();
  });

  it("opens the viewer on a tap: who took it, the album and time, and Simpan foto saves the 2560 px file under its name", () => {
    ui(demo());
    pick("Team building");
    const first = pages[sampleAlbums[2].id].items[0];
    fireEvent.click(within(screen.getByRole("list", { name: /^Foto di album/ })).getAllByRole("button")[0]);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(within(screen.getByRole("dialog")).getByText("Rina Lensa · Studio Aksara")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Simpan foto" }));
    expect(saveFile).toHaveBeenCalledWith(first.urls.download, first.fileName);
    // The frame follows the photo's own proportions, not 4:5.
    expect(screen.getByTestId("viewer-frame").getAttribute("data-ratio")).toBe("own");
  });

  it("says so when an album has no photo to show", () => {
    ui(demo({ open: sampleAlbums[5].id, pages: { [sampleAlbums[5].id]: { items: [], total: 0 } } }));
    expect(screen.getByText("Belum ada foto fotografer")).toBeTruthy();
  });
});

describe("the two sources apart (2 Jan 2027)", () => {
  const both = [...sampleAlbums, ...sampleTeamAlbums];
  it("each tab shows its own albums and photos only, of the same session too", () => {
    ui(demo({ albums: both }));
    expect(strip().getByRole("button", { name: /^Semua/ }).textContent).toBe("Semua519 foto");
    expect(document.body.textContent).not.toContain("Tim WAM");
    cleanup();
    ui({ source: "tim", ...demo({ albums: both }) });
    expect(strip().getAllByRole("button").map(button => button.textContent)).toEqual(["Semua38 foto", "Pemaparan departemenSel, 5 Jan · 29 foto", "Umum9 foto"]);
    expect(screen.getByText("Oleh panitia dan intern")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Foto oleh Tim WAM/ }).length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toContain("Rina");
  });

  it("the team's tab asks for its own photos, has its own address and its own empty words", async () => {
    handler = url => (url === mainWamApi.photographerAlbums ? { albums: both, migrated: true } : { items: samplePhotos(sampleTeamAlbums[0], 3), next: null, total: 38, migrated: true });
    ui({ source: "tim" });
    await screen.findByRole("button", { name: "Unduh semua (38 foto)" });
    expect(request).toHaveBeenCalledWith(mainWamApi.photographerAlbum("tim"));
    pick("Umum");
    expect(window.location.search).toBe(`?tab=tim&album=${sampleTeamAlbums[1].id}`);
    cleanup();
    ui({ source: "tim", ...demo() });
    expect(screen.getByText("Belum ada foto Tim WAM")).toBeTruthy();
  });

  it("is written in the reader's language", () => {
    ui({ source: "tim", ...demo({ albums: both }) }, "en");
    expect(screen.getByText("By the committee and interns")).toBeTruthy();
    expect(document.body.textContent).not.toContain("Tim WAM");
    expect(screen.getAllByRole("button", { name: /^Photo by WAM team/ }).length).toBeGreaterThan(0);
  });
});

describe("the states", () => {
  const loaded = (url: string) => (url === mainWamApi.photographerAlbums ? { albums: sampleAlbums, migrated: true } : { items: samplePhotos(sampleAlbums[0], 3), next: null, total: 3, migrated: true });
  it("shows a skeleton while the albums load, then the albums", async () => {
    handler = loaded;
    ui();
    expect(screen.getByTestId("photographers-skeleton")).toBeTruthy();
    await waitFor(() => expect(screen.getAllByRole("heading", { level: 2 }).length).toBe(1));
    expect(screen.queryByTestId("photographers-skeleton")).toBeNull();
  });

  it("says 'Belum ada foto fotografer' when there is no album", async () => {
    ui();
    expect(await screen.findByText("Belum ada foto fotografer")).toBeTruthy();
    expect(screen.getByText("Foto dari fotografer acara muncul di sini begitu diunggah.")).toBeTruthy();
  });

  it("is calm and offers a retry when there is no connection, and recovers", async () => {
    request.mockImplementationOnce(async () => { throw new Error("offline"); });
    ui();
    expect(await screen.findByText("Foto belum termuat")).toBeTruthy();
    handler = loaded;
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    await waitFor(() => expect(screen.getAllByRole("heading", { level: 2 }).length).toBe(1));
  });

  it("says 'menunggu pembaruan sistem', not an error, before the migration", async () => {
    handler = () => ({ albums: [], migrated: false });
    ui();
    expect(await screen.findByText("Menunggu pembaruan sistem")).toBeTruthy();
    expect(screen.queryByText("Foto belum termuat")).toBeNull();
    expect(screen.getByText("Foto acara bisa dilihat setelah sistem diperbarui.")).toBeTruthy();
  });

  it("makes no request in a preview", () => {
    ui(demo());
    expect(request).not.toHaveBeenCalled();
  });
});
