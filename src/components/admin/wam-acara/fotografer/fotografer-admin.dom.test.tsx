import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { sampleAlbums, samplePhotos } from "@/lib/main-wam/fotografer/sample";
import { AdminApiError } from "@/components/admin/shared/api";
import { TEAM_ID } from "@/lib/main-wam/fotografer/album";
import { mainWamAdminApi } from "@/lib/routes";
import type { AdminFotografer, AdminPhotographer, AdminPhotoItem } from "@/lib/server/main-wam/fotografer/admin";

/*
 * Admin WAM 2026 → Fotografer: make a photographer (the link to copy, then and any time later), the team's uploads apart from theirs, replace or revoke a link, see counts per album, hide
 * or show and delete single photos and whole albums. Nothing destructive happens without its confirmation.
 */

const request = vi.fn();
vi.mock("@/components/admin/shared/api", async importOriginal => ({ ...(await importOriginal<object>()), adminRequest: (...args: unknown[]) => request(...args) }));
const { PhotographersAdmin } = await import("./PhotographersAdmin");
const { PhotographerDetail } = await import("./PhotographerDetail");

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => { cleanup(); request.mockReset(); vi.restoreAllMocks(); });

const crumbs = [{ label: "WAM", href: "/admin/wam2026" }, { label: "Fotografer" }];
const base = { tokenMadeAt: "2027-01-02T03:00:00.000Z", createdAt: "2027-01-02T03:00:00.000Z", createdBy: "Admin", revokedAt: null, expiresAt: null, lastUploadAt: null, tokenHint: "k3Zq" };
const rina: AdminPhotographer = { ...base, id: "00000000-0000-4000-8f00-000000000001", name: "Rina Lensa", studio: "Studio Aksara", status: "aktif", photos: 134, hiddenPhotos: 4, albums: [
  { id: "00000000-0000-4000-8f01-000000000004", key: "hari:2027-01-05", kind: "hari", title: "Seluruh hari", day: "2027-01-05", photos: 100, hidden: 4, hiddenAt: null },
  { id: "00000000-0000-4000-8f01-000000000006", key: "umum", kind: "umum", title: "Umum", day: null, photos: 30, hidden: 0, hiddenAt: null },
] };
const bimo: AdminPhotographer = { ...base, id: "00000000-0000-4000-8f00-000000000002", name: "Bimo Kamera", studio: null, status: "dicabut", revokedAt: "2027-01-05T00:00:00.000Z", tokenHint: "Qw9d", photos: 0, hiddenPhotos: 0, albums: [] };
const team: AdminPhotographer = { ...rina, id: TEAM_ID, name: "Tim WAM", studio: null, photos: 9, hiddenPhotos: 0, albums: [rina.albums[1]] };
const board = (over: Partial<AdminFotografer> = {}): AdminFotografer => ({ migrated: true, storageReady: true, photographers: [rina, bimo], ...over });
const ADDRESS = `https://wam.example/wam2026/fotografer/fg_${"x".repeat(43)}`;

describe("the photographers' list", () => {
  it("shows each one with the link state, the counts, the albums, and the ways to manage them", () => {
    render(<PhotographersAdmin initial={board()} crumbs={crumbs} />);
    const card = screen.getByRole("heading", { name: "Rina Lensa" }).closest("li")!;
    expect(card.textContent).toContain("Studio Aksara");
    for (const text of ["Aktif", "134 foto", "4 disembunyikan", "2 album", "…k3Zq", "Seluruh hari · 5 Jan"]) expect(card.textContent).toContain(text);
    expect(within(card).getByRole("link", { name: "Kelola foto" }).getAttribute("href")).toBe(mainWamAdminApi.photographers.replace("/api/admin/wam2026/fotografer", "/admin/wam2026/fotografer/00000000-0000-4000-8f00-000000000001"));
    expect(within(card).getByRole("button", { name: "Tautan baru" })).toBeTruthy();
    expect(within(card).getByRole("button", { name: "Cabut tautan" })).toBeTruthy();
    // A photographer with photos cannot be deleted; one without photos can, and a revoked one cannot be revoked again.
    expect(within(card).queryByRole("button", { name: "Hapus" })).toBeNull();
    const revoked = screen.getByRole("heading", { name: "Bimo Kamera" }).closest("li")!;
    expect(revoked.textContent).toContain("Dicabut");
    expect(within(revoked).queryByRole("button", { name: "Cabut tautan" })).toBeNull();
    expect(within(revoked).getByRole("button", { name: "Hapus" })).toBeTruthy();
  });

  it("says what to do first when there is nobody yet, and waits calmly for the migration", () => {
    render(<PhotographersAdmin initial={board({ photographers: [] })} crumbs={crumbs} />);
    expect(screen.getByText("Belum ada fotografer")).toBeTruthy();
    cleanup();
    render(<PhotographersAdmin initial={board({ migrated: false, photographers: [] })} crumbs={crumbs} />);
    expect(screen.getByText(/menunggu pembaruan sistem/)).toBeTruthy();
    expect((screen.getAllByRole("button", { name: "Tambah fotografer" })[0] as HTMLButtonElement).disabled).toBe(true);
  });

  it("warns that photographers cannot upload while storage is not set up", () => {
    render(<PhotographersAdmin initial={board({ storageReady: false })} crumbs={crumbs} />);
    expect(screen.getByText(/Penyimpanan foto belum disiapkan/)).toBeTruthy();
  });

  it("makes a photographer, then shows the link to copy", async () => {
    request.mockImplementation(async (url: string, init?: RequestInit) => (init?.method === "POST"
      ? { message: "ok", data: { id: "new", link: "fg_x", address: ADDRESS } } : { message: "", data: board({ photographers: [rina, bimo] }) }));
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<PhotographersAdmin initial={board({ photographers: [] })} crumbs={crumbs} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Tambah fotografer" })[0]);
    fireEvent.change(screen.getByLabelText("Nama fotografer"), { target: { value: "Rina Lensa" } });
    fireEvent.change(screen.getByLabelText("Studio atau nama usaha (boleh kosong)"), { target: { value: "Studio Aksara" } });
    fireEvent.change(screen.getByLabelText(/Tautan berlaku sampai/), { target: { value: "2027-01-08T23:59" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan dan buat tautan" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(mainWamAdminApi.photographers, expect.objectContaining({ method: "POST" })));
    const body = JSON.parse(request.mock.calls.find(([, init]) => init?.method === "POST")![1].body);
    expect(body).toEqual({ name: "Rina Lensa", studio: "Studio Aksara", expiresAt: "2027-01-08T23:59:00+07:00" });
    expect(await screen.findByText(/bisa disalin lagi kapan saja/)).toBeTruthy();
    expect((screen.getByLabelText("Tautan unggah") as HTMLInputElement).value).toBe(ADDRESS);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Salin tautan" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(ADDRESS));
    expect(await screen.findByRole("button", { name: "Tersalin" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Selesai" }));
    // After closing, the link is nowhere on the page.
    expect(document.body.textContent).not.toContain("fg_xxxx");
  });

  it("refuses to save a photographer without a name", () => {
    render(<PhotographersAdmin initial={board()} crumbs={crumbs} previewSheet="tambah" />);
    expect((screen.getByRole("button", { name: "Simpan dan buat tautan" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("replaces a link only after asking, and shows the new one", async () => {
    request.mockImplementation(async (url: string, init?: RequestInit) => (init?.method === "POST" ? { message: "ok", data: { link: "fg_y", address: ADDRESS } } : { message: "", data: board() }));
    render(<PhotographersAdmin initial={board()} crumbs={crumbs} />);
    fireEvent.click(within(screen.getByRole("heading", { name: "Rina Lensa" }).closest("li")!).getByRole("button", { name: "Tautan baru" }));
    expect(await screen.findByText("Buat tautan baru untuk Rina Lensa?")).toBeTruthy();
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Buat tautan baru" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(mainWamAdminApi.photographerLink(rina.id), expect.objectContaining({ method: "POST" })));
    expect(await screen.findByRole("heading", { name: "Tautan baru" })).toBeTruthy();
    expect(screen.getByText(/tautan lama sudah tidak berlaku/i)).toBeTruthy();
    expect((screen.getByLabelText("Tautan unggah") as HTMLInputElement).value).toBe(ADDRESS);
  });

  it("copies a photographer's link again from the list, without making a new one; a revoked one has no such button", async () => {
    request.mockResolvedValue({ message: "", data: { link: "fg_x", address: ADDRESS } });
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<PhotographersAdmin initial={board()} crumbs={crumbs} />);
    const card = screen.getByRole("heading", { name: "Rina Lensa" }).closest("li")!;
    fireEvent.click(within(card).getByRole("button", { name: "Salin tautan" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(ADDRESS));
    expect(await within(card).findByRole("button", { name: "Tersalin" })).toBeTruthy();
    expect(request.mock.calls).toEqual([[mainWamAdminApi.photographerLink(rina.id)]]);
    expect(within(screen.getByRole("heading", { name: "Bimo Kamera" }).closest("li")!).queryByRole("button", { name: "Salin tautan" })).toBeNull();
  });

  it("shows the link in a sheet when the browser refuses the clipboard, and says why when it cannot be copied", async () => {
    request.mockResolvedValueOnce({ message: "", data: { link: "fg_x", address: ADDRESS } });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => { throw new Error("NotAllowedError"); } }, configurable: true });
    render(<PhotographersAdmin initial={board()} crumbs={crumbs} />);
    const copy = () => fireEvent.click(within(screen.getByRole("heading", { name: "Rina Lensa" }).closest("li")!).getByRole("button", { name: "Salin tautan" }));
    copy();
    expect((await screen.findByLabelText("Tautan unggah") as HTMLInputElement).value).toBe(ADDRESS);
    fireEvent.click(screen.getByRole("button", { name: "Selesai" }));
    request.mockRejectedValueOnce(new AdminApiError("Tautan lama ini tidak bisa disalin lagi"));
    copy();
    expect(await screen.findByText(/tidak bisa disalin lagi/)).toBeTruthy();
  });

  it("keeps Tim WAM apart: its own part, no link, and a stop that asks first", async () => {
    request.mockResolvedValue({ message: "Unggahan Tim WAM dihentikan.", data: board({ photographers: [{ ...team, status: "dicabut", revokedAt: "2027-01-05T00:00:00.000Z" }, rina] }) });
    render(<PhotographersAdmin initial={board({ photographers: [team, rina] })} crumbs={crumbs} />);
    const list = screen.getByRole("list", { name: "Daftar fotografer" });
    expect(within(list).getAllByRole("heading").map(heading => heading.textContent)).toEqual(["Rina Lensa"]);
    const part = within(screen.getByRole("region", { name: "Tim WAM" }));
    expect(part.getByText("9 foto")).toBeTruthy();
    expect(part.queryByRole("button", { name: /tautan/i })).toBeNull();
    fireEvent.click(part.getByRole("button", { name: "Hentikan unggahan" }));
    await screen.findByText("Hentikan unggahan Tim WAM?");
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Hentikan unggahan" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(mainWamAdminApi.photographerLink(TEAM_ID), { method: "DELETE" }));
    expect(await part.findByRole("button", { name: "Buka unggahan lagi" })).toBeTruthy();
  });

  it("still asks for a first photographer when only Tim WAM has photos", () => {
    render(<PhotographersAdmin initial={board({ photographers: [team] })} crumbs={crumbs} />);
    expect(screen.getByText("Belum ada fotografer")).toBeTruthy();
  });

  it("revokes a link only after asking, and asks again nothing when cancelled", async () => {
    request.mockResolvedValue({ message: "Tautan dicabut.", data: board() });
    render(<PhotographersAdmin initial={board()} crumbs={crumbs} />);
    const card = screen.getByRole("heading", { name: "Rina Lensa" }).closest("li")!;
    fireEvent.click(within(card).getByRole("button", { name: "Cabut tautan" }));
    expect(await screen.findByText("Cabut tautan Rina Lensa?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    await waitFor(() => expect(screen.queryByText("Cabut tautan Rina Lensa?")).toBeNull());
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(within(card).getByRole("button", { name: "Cabut tautan" }));
    await screen.findByText("Cabut tautan Rina Lensa?");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cabut tautan" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(mainWamAdminApi.photographerLink(rina.id), expect.objectContaining({ method: "DELETE" })));
  });

  it("deletes a photographer without photos only after asking", async () => {
    request.mockResolvedValue({ message: "Fotografer dihapus.", data: board() });
    render(<PhotographersAdmin initial={board()} crumbs={crumbs} />);
    fireEvent.click(screen.getByRole("button", { name: "Hapus" }));
    expect(await screen.findByText("Hapus Bimo Kamera?")).toBeTruthy();
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Hapus fotografer" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(mainWamAdminApi.photographer(bimo.id), expect.objectContaining({ method: "DELETE" })));
  });
});

describe("one photographer's page", () => {
  const items = (): AdminPhotoItem[] => samplePhotos(sampleAlbums[3], 6).map((item, index) => ({ ...item, hidden: index === 1 }));
  const detail = () => render(<PhotographerDetail initial={{ photographer: rina, page: { items: items(), next: null, total: 6, migrated: true } }} crumbs={crumbs} />);

  it("shows the albums with their counts, and a grid of photos where hidden ones are marked", () => {
    detail();
    expect(screen.getByRole("heading", { level: 1, name: "Rina Lensa" })).toBeTruthy();
    expect(screen.getByText("100 tampil · 4 foto disembunyikan")).toBeTruthy();
    expect(screen.getByRole("list", { name: "Foto fotografer" }).querySelectorAll("li")).toHaveLength(6);
    expect(screen.getAllByText("Disembunyikan").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole("button", { name: "Sembunyikan foto dari aplikasi" })).toHaveLength(5);
    expect(screen.getAllByRole("button", { name: "Tampilkan foto di aplikasi" })).toHaveLength(1);
  });

  it("hides and shows a single photo without asking (it can be undone), and says so", async () => {
    request.mockImplementation(async (url: string, init?: RequestInit) => (init?.method === "PATCH" ? { message: "Foto disembunyikan dari aplikasi.", data: null } : url === mainWamAdminApi.photographers ? { message: "", data: { photographers: [rina] } } : { message: "", data: { items: items(), next: null, total: 6, migrated: true } }));
    detail();
    const target = items()[0];
    fireEvent.click(screen.getAllByRole("button", { name: "Sembunyikan foto dari aplikasi" })[0]);
    await waitFor(() => expect(request).toHaveBeenCalledWith(mainWamAdminApi.photographerPhoto(target.id), { method: "PATCH", body: JSON.stringify({ hidden: true }) }));
    expect(await screen.findByText("Foto disembunyikan dari aplikasi.")).toBeTruthy();
  });

  it("deletes a single photo only after asking, naming what is lost", async () => {
    request.mockImplementation(async (url: string, init?: RequestInit) => (init?.method === "DELETE" ? { message: "Foto dihapus.", data: null } : url === mainWamAdminApi.photographers ? { message: "", data: { photographers: [rina] } } : { message: "", data: { items: items().slice(1), next: null, total: 5, migrated: true } }));
    detail();
    fireEvent.click(screen.getAllByRole("button", { name: "Hapus foto" })[0]);
    expect(await screen.findByText("Hapus foto ini?")).toBeTruthy();
    expect(screen.getByText(/untuk selamanya.*Tidak bisa dibatalkan/)).toBeTruthy();
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole("button", { name: "Hapus foto" }).at(-1)!);
    await waitFor(() => expect(request).toHaveBeenCalledWith(mainWamAdminApi.photographerPhoto(items()[0].id), { method: "DELETE" }));
  });

  it("asks before hiding an album, and again before deleting it (with the number of photos that go)", async () => {
    request.mockImplementation(async (url: string) => (url === mainWamAdminApi.photographers ? { message: "", data: { photographers: [rina] } } : { message: "ok", data: { items: items(), next: null, total: 6, migrated: true } }));
    detail();
    fireEvent.click(screen.getAllByRole("button", { name: "Sembunyikan album" })[0]);
    expect(await screen.findByText("Sembunyikan album Seluruh hari?")).toBeTruthy();
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    await waitFor(() => expect(screen.queryByText("Sembunyikan album Seluruh hari?")).toBeNull());
    fireEvent.click(screen.getAllByRole("button", { name: "Hapus album" })[0]);
    expect(await screen.findByText("Hapus album Seluruh hari?")).toBeTruthy();
    expect(screen.getByText(/104 foto di album ini dihapus untuk selamanya/)).toBeTruthy();
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Hapus album dan fotonya" }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(mainWamAdminApi.photographerAlbum(rina.albums[0].id), { method: "DELETE" }));
  });

  it("pages the photos with 'Muat lagi' and narrows them by album", async () => {
    request.mockImplementation(async () => ({ message: "", data: { items: items().slice(0, 2).map(item => ({ ...item, id: `${item.id.slice(0, -1)}9` })), next: null, total: 8, migrated: true } }));
    render(<PhotographerDetail initial={{ photographer: rina, page: { items: items(), next: "f~2027-01-05T02:00:00.000Z~00000000-0000-4000-8f02-000000000001", total: 8, migrated: true } }} crumbs={crumbs} />);
    fireEvent.click(screen.getByRole("button", { name: "Muat lagi" }));
    await waitFor(() => expect(screen.getByRole("list", { name: "Foto fotografer" }).querySelectorAll("li")).toHaveLength(8));
    expect(request).toHaveBeenCalledWith(mainWamAdminApi.photographerPhotos(rina.id, { album: undefined, before: "f~2027-01-05T02:00:00.000Z~00000000-0000-4000-8f02-000000000001" }));
    fireEvent.click(screen.getByRole("button", { name: /^Umum/ }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(mainWamAdminApi.photographerPhotos(rina.id, { album: rina.albums[1].id })));
  });
});
