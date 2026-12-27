import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { sampleAdminPeople, sampleAdminSeats, sampleAdminSessions, sampleAdminSettings, sampleAdminTrips } from "@/lib/main-wam/admin/sample";
import { samplePeople } from "@/lib/main-wam/sample";
import { eventDates } from "@/lib/main-wam/rundown";
import { mainWamAdminApi } from "@/lib/routes";

const request = vi.fn();
vi.mock("@/components/admin/shared/api", async importOriginal => ({ ...(await importOriginal<object>()), adminRequest: (...args: unknown[]) => request(...args) }));
vi.mock("next/link", () => ({ default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => <a href={href} {...props}>{children}</a> }));
const { TripsEditor } = await import("./TripsEditor");

// jsdom has no modal dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) { this.removeAttribute("open"); };
});
afterEach(() => { cleanup(); request.mockReset(); });

const train = sampleAdminTrips[1];
const shuttle = sampleAdminTrips[2];
const board = { trips: sampleAdminTrips, seats: sampleAdminSeats };

/** Opens the seats of the first step with this title (berangkat comes first). */
function openSeats(title = train.title, guests: Record<string, { name: string; seat: string }[]> = {}) {
  render(<TripsEditor initial={{ ...board, guests }} migrated sessions={sampleAdminSessions()} people={sampleAdminPeople} dates={eventDates(sampleAdminSettings().event)} crumbs={[]} title="Perjalanan" />);
  fireEvent.click(screen.getAllByRole("button", { name: `Atur kursi ${title}` })[0]);
  return screen.getByRole("dialog", { name: `Kursi · ${title}` });
}
const field = (sheet: HTMLElement, label: string) => within(sheet).getByRole("textbox", { name: label }) as HTMLInputElement;
const type = (sheet: HTMLElement, label: string, value: string) => fireEvent.change(field(sheet, label), { target: { value } });
const saveButton = (sheet: HTMLElement) => within(sheet).getByRole("button", { name: /^Simpan/ }) as HTMLButtonElement;

describe("Kursi per orang", () => {
  it("lists everyone with gerbong and kursi in place, searches by name and shows who has no seat yet", () => {
    const sheet = openSeats();
    expect(field(sheet, "Gerbong Rani Contoh").value).toBe("3");
    expect(field(sheet, "Kursi Rani Contoh").value).toBe("12A");
    expect(field(sheet, "Gerbong Arman Contoh").value).toBe("");
    expect(within(sheet).getByText(/1 dari 20 orang sudah dapat kursi/)).toBeTruthy();
    expect(saveButton(sheet).disabled).toBe(true);

    fireEvent.click(within(sheet).getByRole("button", { name: /Belum dapat kursi/ }));
    expect(within(sheet).queryByRole("textbox", { name: "Kursi Rani Contoh" })).toBeNull();
    expect(within(sheet).getByRole("textbox", { name: "Kursi Arman Contoh" })).toBeTruthy();

    fireEvent.click(within(sheet).getByRole("button", { name: /Semua/ }));
    fireEvent.change(within(sheet).getByRole("searchbox", { name: "Cari nama" }), { target: { value: "arm" } });
    expect(within(sheet).getAllByRole("row")).toHaveLength(2); // header + Arman
    fireEvent.change(within(sheet).getByRole("searchbox", { name: "Cari nama" }), { target: { value: "zzz" } });
    expect(within(sheet).getByText("Tidak ada nama yang cocok.")).toBeTruthy();
  });

  it("changes one seat in place and saves only that row, leaving everyone else as they are", async () => {
    request.mockResolvedValue({ data: board, message: "Kursi 1 orang tersimpan." });
    const sheet = openSeats();
    type(sheet, "Gerbong Arman Contoh", "3");
    type(sheet, "Kursi Arman Contoh", "14b");
    expect(saveButton(sheet).textContent).toBe("Simpan 1 perubahan");
    fireEvent.click(saveButton(sheet));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    const [url, init] = request.mock.calls[0] as [string, { method: string; body: string }];
    expect(url).toBe(mainWamAdminApi.tripSeats(train.id));
    expect(init.method).toBe("PUT");
    expect(JSON.parse(init.body)).toEqual({ seats: [{ employeeId: samplePeople.arman.id, seat: "Gerbong 3 · Kursi 14B", vehicle: "" }], replace: false });
  });

  it("undoes one row back to what is saved", () => {
    const sheet = openSeats();
    type(sheet, "Kursi Rani Contoh", "1A");
    expect(saveButton(sheet).textContent).toBe("Simpan 1 perubahan");
    fireEvent.click(within(sheet).getByRole("button", { name: "Batalkan perubahan Rani Contoh" }));
    expect(field(sheet, "Kursi Rani Contoh").value).toBe("12A");
    expect(saveButton(sheet).disabled).toBe(true);
  });

  it("swaps two people's seats and saves both rows", async () => {
    request.mockResolvedValue({ data: board, message: "Kursi 2 orang tersimpan." });
    const sheet = openSeats();
    type(sheet, "Gerbong Arman Contoh", "5");
    type(sheet, "Kursi Arman Contoh", "8C");
    fireEvent.click(within(sheet).getByRole("button", { name: "Tukar kursi Rani Contoh" }));
    const panel = within(sheet).getByRole("group", { name: /Tukar kursi Rani Contoh \(Gerbong 3, kursi 12A\) dengan/ });
    fireEvent.change(within(panel).getByRole("combobox", { name: /Orang yang ditukar/ }), { target: { value: "Arman Contoh · BOD" } });
    expect(within(panel).getByText("Arman Contoh sekarang: Gerbong 5, kursi 8C.")).toBeTruthy();
    fireEvent.click(within(panel).getByRole("button", { name: "Tukar" }));
    expect(field(sheet, "Gerbong Rani Contoh").value).toBe("5");
    expect(field(sheet, "Kursi Arman Contoh").value).toBe("12A");
    expect(within(sheet).getByRole("status").textContent).toMatch(/Kursi Rani Contoh dan Arman Contoh ditukar/);
    fireEvent.click(saveButton(sheet));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    const sent = JSON.parse((request.mock.calls[0][1] as { body: string }).body);
    expect(sent.replace).toBe(false);
    expect(sent.seats).toEqual(expect.arrayContaining([
      { employeeId: samplePeople.rani.id, seat: "Gerbong 5 · Kursi 8C", vehicle: "" },
      { employeeId: samplePeople.arman.id, seat: "Gerbong 3 · Kursi 12A", vehicle: "" },
    ]));
  });

  it("warns about two people on one seat before saving, and Ubah dulu keeps it unsaved", async () => {
    const sheet = openSeats();
    type(sheet, "Gerbong Arman Contoh", "3");
    type(sheet, "Kursi Arman Contoh", "12A");
    expect(within(sheet).getByText("Sama dengan Rani Contoh")).toBeTruthy();
    fireEvent.click(saveButton(sheet));
    const ask = await screen.findByRole("dialog", { name: "Ada kursi yang dipakai dua orang" });
    expect(ask.textContent).toContain("Gerbong 3, kursi 12A: Arman Contoh dan Rani Contoh");
    fireEvent.click(within(ask).getByRole("button", { name: "Ubah dulu" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Ada kursi yang dipakai dua orang" })).toBeNull());
    expect(request).not.toHaveBeenCalled();
    expect(within(sheet).getByRole("button", { name: /Kursi sama/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("clears a seat by emptying both cells, and a bus step edits Kendaraan", async () => {
    request.mockResolvedValue({ data: board, message: "Kursi 1 orang tersimpan." });
    const sheet = openSeats(shuttle.title);
    expect(field(sheet, "Kendaraan Rani Contoh").value).toBe("Bus 2");
    type(sheet, "Kendaraan Rani Contoh", "");
    fireEvent.click(saveButton(sheet));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(JSON.parse((request.mock.calls[0][1] as { body: string }).body).seats).toEqual([{ employeeId: samplePeople.rani.id, seat: "", vehicle: "" }]);
  });

  it("asks before closing with unsaved changes", async () => {
    const sheet = openSeats();
    type(sheet, "Kursi Arman Contoh", "2B");
    fireEvent.click(within(sheet).getAllByRole("button", { name: "Tutup" }).at(-1)!);
    const ask = await screen.findByRole("dialog", { name: "Buang perubahan?" });
    fireEvent.click(within(ask).getByRole("button", { name: "Kembali" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Buang perubahan?" })).toBeNull());
    expect(screen.getByRole("dialog", { name: `Kursi · ${train.title}` })).toBeTruthy();
  });
});

describe("Bukan peserta (fotografer, kru)", () => {
  const two = { [train.id]: [{ name: "Fotografer 1", seat: "Gerbong 3 · Kursi 13A" }, { name: "Fotografer 2", seat: "Gerbong 3 · Kursi 13B" }] };
  const body = () => JSON.parse((request.mock.calls[0] as [string, { body: string }])[1].body);

  it("adds someone by name with a seat and saves the whole list, no participant touched", async () => {
    request.mockResolvedValue({ data: { ...board, guests: two }, message: "Kursi 1 orang tersimpan." });
    const sheet = openSeats();
    fireEvent.click(within(sheet).getByRole("button", { name: "Tambah orang" }));
    expect(saveButton(sheet).disabled).toBe(true);
    type(sheet, "Nama", "Fotografer 1");
    type(sheet, "Gerbong Fotografer 1", "3");
    type(sheet, "Kursi Fotografer 1", "13a");
    expect(saveButton(sheet).textContent).toBe("Simpan 1 perubahan");
    fireEvent.click(saveButton(sheet));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(body()).toEqual({ seats: [], replace: false, guests: [{ name: "Fotografer 1", seat: "Gerbong 3 · Kursi 13A" }] });
    await waitFor(() => expect(screen.getByText("2 bukan peserta")).toBeTruthy());
  });

  it("changes and removes the saved ones", async () => {
    request.mockResolvedValue({ data: board, message: "Kursi 1 orang tersimpan." });
    const sheet = openSeats(train.title, two);
    expect(field(sheet, "Kursi Fotografer 2").value).toBe("13B");
    expect(saveButton(sheet).disabled).toBe(true);
    type(sheet, "Kursi Fotografer 1", "14C");
    fireEvent.click(within(sheet).getByRole("button", { name: "Lepas Fotografer 2" }));
    fireEvent.click(saveButton(sheet));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(body().guests).toEqual([{ name: "Fotografer 1", seat: "Gerbong 3 · Kursi 14C" }]);
  });

  it("asks for a name, and flags a seat a participant already has", async () => {
    const sheet = openSeats();
    fireEvent.click(within(sheet).getByRole("button", { name: "Tambah orang" }));
    type(sheet, "Gerbong Orang 1", "3");
    type(sheet, "Kursi Orang 1", "12A");
    expect(within(sheet).getByText("Sama dengan Rani Contoh")).toBeTruthy();
    expect(within(sheet).getByText("Sama dengan Orang 1")).toBeTruthy();
    fireEvent.click(saveButton(sheet));
    expect(await within(sheet).findByText("Isi nama untuk tiap orang yang bukan peserta, atau hapus barisnya.")).toBeTruthy();
    expect(request).not.toHaveBeenCalled();
  });

  it("is only on a train", () => {
    const sheet = openSeats(shuttle.title);
    expect(within(sheet).queryByText("Bukan peserta")).toBeNull();
  });
});
