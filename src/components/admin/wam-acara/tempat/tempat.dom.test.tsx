import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { AdminApiError } from "@/components/admin/shared/api";
import { sampleVenueBoard } from "@/lib/main-wam/admin/sample-venues";
import { mainWamAdminApi } from "@/lib/routes";

const request = vi.fn();
vi.mock("@/components/admin/shared/api", async importOriginal => ({ ...(await importOriginal<object>()), adminRequest: (...args: unknown[]) => request(...args) }));
vi.mock("../game/square-photo", () => ({ shrinkPhoto: async (file: File) => file }));
const { VenuesAdmin } = await import("./VenuesAdmin");

// jsdom has no modal dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) { this.removeAttribute("open"); };
});
afterEach(() => { cleanup(); request.mockReset(); });

const NOW = Date.parse("2026-12-31T10:00:00Z");
const open = (name: string) => { render(<VenuesAdmin initial={sampleVenueBoard()} now={NOW} />); fireEvent.click(screen.getByRole("button", { name: `Ubah ${name}` })); return screen.getByRole("dialog", { name: `Ubah ${name}` }); };
const sent = (call = 0) => JSON.parse(request.mock.calls[call][1].body);
const save = () => fireEvent.click(screen.getByRole("button", { name: "Simpan" }));

describe("Tempat dan hotel", () => {
  it("lists every place with whether it shows and which photos are held", () => {
    render(<VenuesAdmin initial={sampleVenueBoard()} now={NOW} />);
    const [first, , last] = within(screen.getByRole("list", { name: "Daftar tempat" })).getAllByRole("listitem");
    expect(first.textContent).toMatch(/Tampil.*2 foto.*1 foto ditahan/);
    expect(last.textContent).toMatch(/Tersembunyi.*Belum ada foto/);
  });

  it("saves a changed description with the version it was opened at, and leaves the held photo held", async () => {
    const dialog = open("Tempat Contoh");
    expect(within(dialog).getByText(/Ditahan sampai 5 Jan 18\.00 WIB/)).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText("Deskripsi"), { target: { value: "Deskripsi baru." } });
    request.mockResolvedValue({ data: sampleVenueBoard(), message: "Tempat Contoh tersimpan." });
    save();
    await screen.findByText("Tempat Contoh tersimpan.");
    expect(request.mock.calls[0][0]).toBe(mainWamAdminApi.venue("contoh"));
    expect(sent()).toMatchObject({ version: "2026-12-31T09:00:00.123456+00:00", venue: { about: "Deskripsi baru.", photos: [{ from: null }, { from: "2027-01-05T18:00:00+07:00" }] } });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("changes a floor on the hotel's page and adds a part with only a photo", async () => {
    const dialog = open("Hotel Contoh");
    fireEvent.change(within(dialog).getAllByLabelText(/Lantai atau letak/)[1], { target: { value: "Lantai 3" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tambah bagian" }));
    fireEvent.change(within(dialog).getAllByLabelText("Judul bagian")[2], { target: { value: "Denah" } });
    request.mockResolvedValueOnce({ data: { key: "main-wam/tempat/baru.jpg", src: "https://r2/baru", width: 2000, height: 1500 } });
    const inputs = dialog.querySelectorAll<HTMLInputElement>("input[type=file]");
    fireEvent.change(inputs[inputs.length - 1], { target: { files: [new File(["x"], "denah.png", { type: "image/png" })] } });
    const captions = await waitFor(() => { const found = within(dialog).getAllByLabelText("Keterangan foto 1"); expect(found).toHaveLength(3); return found; });
    // Without its caption the photo is not saved, and the sheet says so.
    save();
    expect((await screen.findByRole("alert")).textContent).toContain("Tulis keterangan fotonya.");
    expect(request).toHaveBeenCalledTimes(1);
    fireEvent.change(captions[2], { target: { value: "Denah hotel" } });
    request.mockResolvedValueOnce({ data: sampleVenueBoard(), message: "Tersimpan." });
    save();
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    const { sections } = sent(1).venue;
    expect(sections[0].items[1].where).toBe("Lantai 3");
    expect(sections[2]).toMatchObject({ title: "Denah", items: [], photos: [{ key: "main-wam/tempat/baru.jpg", caption: "Denah hotel", width: 2000, height: 1500 }] });
  });

  it("brings back what was just removed, and asks before throwing changes away", () => {
    const dialog = open("Tempat Contoh");
    fireEvent.click(within(dialog).getByRole("button", { name: "Hapus Jam buka" }));
    expect(within(dialog).queryByDisplayValue("Jam buka")).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Urungkan" }));
    expect(within(dialog).getByDisplayValue("Jam buka")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("switch", { name: /Tampilkan ke peserta/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Batal" }));
    expect(within(dialog).getByText("Perubahanmu belum disimpan.")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Buang perubahan" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(request).not.toHaveBeenCalled();
  });

  it("keeps the sheet and the text when somebody else changed the place first", async () => {
    const dialog = open("Tempat Contoh");
    fireEvent.change(within(dialog).getByLabelText("Kenapa kita ke sini"), { target: { value: "Alasan baru." } });
    request.mockRejectedValue(new AdminApiError("Tempat ini baru saja diubah orang lain."));
    save();
    expect((await screen.findByRole("alert")).textContent).toContain("diubah orang lain");
    expect(within(dialog).getByDisplayValue("Alasan baru.")).toBeTruthy();
  });

  it("adds a new place, hidden unless it is turned on", async () => {
    render(<VenuesAdmin initial={sampleVenueBoard()} now={NOW} />);
    fireEvent.click(screen.getByRole("button", { name: "Tambah tempat" }));
    const dialog = screen.getByRole("dialog", { name: "Tambah tempat" });
    expect(within(dialog).queryByRole("button", { name: "Tambah bagian" })).toBeNull();
    fireEvent.change(within(dialog).getByLabelText("Nama tempat"), { target: { value: "Warung Baru" } });
    save();
    expect((await screen.findByRole("alert")).textContent).toContain("2 isian perlu diperbaiki");
    fireEvent.change(within(dialog).getByLabelText("Deskripsi"), { target: { value: "Warung." } });
    fireEvent.change(within(dialog).getByLabelText("Kenapa kita ke sini"), { target: { value: "Dekat." } });
    request.mockResolvedValue({ data: sampleVenueBoard(), message: "Warung Baru ditambahkan." });
    save();
    await screen.findByText("Warung Baru ditambahkan.");
    expect(request.mock.calls[0]).toMatchObject([mainWamAdminApi.venues, { method: "POST" }]);
    expect(sent()).toEqual({ venue: { published: false, name: "Warung Baru", address: null, aliases: [], about: "Warung.", reason: "Dekat.", facts: [], photos: [], sections: [] } });
  });

  it("says plainly that it waits for the system update", () => {
    render(<VenuesAdmin initial={{ venues: [], migrated: false, storage: true, links: {}, broken: [] }} />);
    expect(screen.getByText(/menunggu pembaruan sistem/)).toBeTruthy();
  });
});
