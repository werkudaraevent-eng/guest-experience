import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { sampleAlbumPages, sampleAlbums, samplePhotos } from "@/lib/main-wam/fotografer/sample";
import { mainWamApi } from "@/lib/routes";
import { LangProvider } from "@/components/main-wam/i18n";
import { ToastProvider } from "@/components/main-wam/ui";

/*
 * Galeri, tab Fotografer: albums by day (newest first), one album as a grid of three, paged; the viewer saves the 2560 px file; the empty,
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
const rinaPemaparan = sampleAlbums[3];
const demo = (over: Partial<PhotographerDemo> = {}) => ({ demo: { status: "ok" as const, albums: sampleAlbums, pages, ...over } });
const openAlbum = (title: string, name = "Rina Lensa") => fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${title}, oleh ${name}`) }));

describe("the albums", () => {
  it("are grouped by day, the newest day first and Umum last, each with its photographer and number of photos", () => {
    ui(demo());
    const headings = screen.getAllByRole("heading", { level: 2 }).map(heading => heading.textContent);
    expect(headings).toEqual(["Rab, 6 Jan", "Sel, 5 Jan", "Umum"]);
    const albums = screen.getAllByRole("button").map(button => button.getAttribute("aria-label")).filter(label => !label?.startsWith("Unduh semua"));
    expect(albums[0]).toBe("Gala Dinner & Awarding, oleh Rina Lensa, 212 foto");
    expect(albums).toContain("Seluruh hari, oleh Bimo Kamera, 48 foto");
    expect(albums.at(-1)).toBe("Umum, oleh Rina Lensa, 12 foto");
    // The studio shows beside the name; two photographers' albums of one session are two rows.
    expect(screen.getAllByText("Rina Lensa · Studio Aksara").length).toBeGreaterThan(1);
    expect(albums.filter(label => label?.startsWith("Pemaparan departemen"))).toHaveLength(2);
  });

  it("write the whole-day and Umum albums in the reader's language", () => {
    ui(demo(), "en");
    expect(screen.getByRole("button", { name: /^Whole day, oleh Bimo Kamera|^Whole day/ })).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 2 }).map(heading => heading.textContent).at(-1)).toBe("General");
  });

  it("show a cover where there is one, and the title (not only the picture) names the album", () => {
    ui(demo());
    expect(document.querySelectorAll("img").length).toBe(sampleAlbums.length);
  });
});

describe("one album", () => {
  it("opens as a grid of three tiles with a way back, its title, who and when, and the count", () => {
    ui(demo());
    openAlbum("Pemaparan departemen");
    expect(screen.getByRole("heading", { level: 2, name: "Pemaparan departemen" })).toBeTruthy();
    expect(screen.getByText("Sel, 5 Jan · Rina Lensa · Studio Aksara")).toBeTruthy();
    expect(screen.getByText("124 foto")).toBeTruthy();
    const grid = screen.getByRole("list", { name: "Foto di album Pemaparan departemen" });
    expect(within(grid).getAllByRole("button")).toHaveLength(pages[rinaPemaparan.id].items.length);
    fireEvent.click(screen.getByRole("button", { name: "Semua album" }));
    expect(screen.getAllByRole("heading", { level: 2 }).length).toBe(3);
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
        : { items: samplePhotos(sampleAlbums[0], 60, 60), next: null, total: null, migrated: true });
    ui();
    await waitFor(() => screen.getByRole("button", { name: /^Gala Dinner/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Gala Dinner/ }));
    const grid = await screen.findByRole("list", { name: /^Foto di album/ });
    expect(within(grid).getAllByRole("button")).toHaveLength(60);
    expect(screen.getByText("212 foto")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Muat lagi" }));
    await waitFor(() => expect(within(screen.getByRole("list", { name: /^Foto di album/ })).getAllByRole("button")).toHaveLength(120));
    expect(request).toHaveBeenCalledWith(mainWamApi.photographerAlbum(sampleAlbums[0].id, "f~2027-01-06T02:00:00.000Z~00000000-0000-4000-8f02-000000000001"));
    expect(screen.queryByRole("button", { name: "Muat lagi" })).toBeNull();
  });

  it("opens the viewer on a tap: who took it, the album and time, and Simpan foto saves the 2560 px file under its name", () => {
    ui(demo());
    openAlbum("Pemaparan departemen");
    const first = pages[rinaPemaparan.id].items[0];
    fireEvent.click(within(screen.getByRole("list", { name: /^Foto di album/ })).getAllByRole("button")[0]);
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText("Rina Lensa · Studio Aksara")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Simpan foto" }));
    expect(saveFile).toHaveBeenCalledWith(first.urls.download, first.fileName);
    // The frame follows the photo's own proportions, not 4:5.
    expect(screen.getByTestId("viewer-frame").getAttribute("data-ratio")).toBe("own");
  });

  it("says so when an album has no photo to show", () => {
    ui(demo({ open: sampleAlbums[5].id, pages: { [sampleAlbums[5].id]: { items: [], total: 0 } } }));
    expect(screen.getByText("Belum ada foto dari fotografer")).toBeTruthy();
  });
});

describe("the states", () => {
  it("shows a skeleton while the albums load, then the albums", async () => {
    handler = () => ({ albums: sampleAlbums, migrated: true });
    ui();
    expect(screen.getByTestId("photographers-skeleton")).toBeTruthy();
    await waitFor(() => expect(screen.getAllByRole("heading", { level: 2 }).length).toBe(3));
    expect(screen.queryByTestId("photographers-skeleton")).toBeNull();
  });

  it("says 'Belum ada foto dari fotografer' when there is no album", async () => {
    ui();
    expect(await screen.findByText("Belum ada foto dari fotografer")).toBeTruthy();
    expect(screen.getByText("Foto dari fotografer acara dan tim WAM muncul di sini begitu diunggah.")).toBeTruthy();
  });

  it("is calm and offers a retry when there is no connection, and recovers", async () => {
    request.mockImplementationOnce(async () => { throw new Error("offline"); });
    ui();
    expect(await screen.findByText("Album belum termuat")).toBeTruthy();
    handler = () => ({ albums: sampleAlbums, migrated: true });
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    await waitFor(() => expect(screen.getAllByRole("heading", { level: 2 }).length).toBe(3));
  });

  it("says 'menunggu pembaruan sistem', not an error, before the migration", async () => {
    handler = () => ({ albums: [], migrated: false });
    ui();
    expect(await screen.findByText("Menunggu pembaruan sistem")).toBeTruthy();
    expect(screen.queryByText("Album belum termuat")).toBeNull();
    expect(screen.getByText("Foto dari fotografer bisa dilihat setelah sistem diperbarui.")).toBeTruthy();
  });

  it("makes no request in a preview", () => {
    ui(demo());
    expect(request).not.toHaveBeenCalled();
  });
});
