import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { DEFAULT_OPTIONS } from "@/lib/hosting/fields";
import { SAMPLE_ROOMS } from "@/lib/hosting/rooms";
import { PROTOTYPE_TODAY, sampleVisits } from "@/lib/hosting/visit";
import { GuestsPage } from "./GuestsPage";
import { HostingOverview } from "./HostingOverview";
import { HostingSettings } from "./HostingSettings";
import { VisitsPage } from "./VisitsPage";
import { HostingAdminLinks } from "./base";
import { hostingAdminGroups, hostingAdminHref } from "./sections";

/* Admin Hosting in Journey Admin (8 Dec 2026): made-up visits, kept in memory. */
afterEach(cleanup);
beforeEach(() => { URL.createObjectURL = vi.fn(() => "blob:test"); URL.revokeObjectURL = vi.fn(); });
const visits = () => sampleVisits();
const today = PROTOTYPE_TODAY;

it("has four sections in three menu groups, each reachable by its own link", () => {
  expect(hostingAdminGroups().map(group => [group.label, group.sections.map(section => section.key)])).toEqual([
    ["Ikhtisar", ["ringkasan"]], ["Kunjungan", ["kunjungan", "tamu"]], ["Pengaturan", ["pengaturan"]],
  ]);
  expect(hostingAdminHref("tamu", "&tamu=orang%3A62812")).toBe("/dev-preview/hosting-admin?bagian=tamu&tamu=orang%3A62812");
  expect(hostingAdminHref("ringkasan")).toBe("/dev-preview/hosting-admin");
});

it("lists visits as a table with a status word each and filters them", () => {
  render(<VisitsPage visits={visits()} today={today} gaGroup="" />);
  const table = screen.getByRole("table");
  expect(within(table).getAllByRole("row")).toHaveLength(4); // the header and three upcoming
  expect(within(table).getAllByText("GA belum diberi tahu")).toHaveLength(3);
  fireEvent.click(screen.getByRole("button", { name: /Selesai/ }));
  expect(within(screen.getByRole("table")).getByText("Kunjungan Bank Contoh")).toBeTruthy();
  expect(within(screen.getByRole("table")).getByText("Selesai, 2 dari 2 hadir")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Semua/ }));
  fireEvent.change(screen.getByRole("searchbox", { name: "Cari kunjungan" }), { target: { value: "Raka" } });
  expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(2);
  fireEvent.change(screen.getByRole("searchbox", { name: "Cari kunjungan" }), { target: { value: "zzz" } });
  expect(screen.getByText("Tidak ada kunjungan yang cocok dengan pencarian ini.")).toBeTruthy();
});

it("opens a visit with all its detail, empty fields as a dash, its guests, and its history newest first", () => {
  render(<VisitsPage visits={visits()} today={today} gaGroup="" />);
  fireEvent.click(screen.getByRole("button", { name: "Buka Kunjungan PT Maju Bersama" }));
  const sheet = within(screen.getByRole("dialog", { name: "Kunjungan PT Maju Bersama" }));
  expect(sheet.getByText("Undangan lengkap")).toBeTruthy();
  expect(sheet.getByText("Calon klien")).toBeTruthy(); // a detail field
  expect(sheet.getByText("Bapak Andi Contoh")).toBeTruthy();
  expect(sheet.getByText("Vegetarian; Alergi: udang")).toBeTruthy(); // what the guest answered about food
  expect(sheet.getByText("Bisa hadir")).toBeTruthy(); // what the guest answered to "can you come"
  expect(sheet.getAllByText("Belum menjawab")).toHaveLength(4); // two guests, a reply and food each
  expect(sheet.getByText("1 dari 3 menjawab, 1 punya kebutuhan khusus")).toBeTruthy();
  expect(sheet.getAllByText("Dibuka").length).toBeGreaterThan(0);
  expect(sheet.getAllByText("-").length).toBeGreaterThan(3); // what was not filled in
  const items = sheet.getAllByRole("row").filter(item => item.querySelector("time"));
  expect(items[0].textContent).toContain("membuka undangan"); // newest first
  expect(items[items.length - 1].textContent).toContain("Kunjungan dibuat oleh Dita Contoh");
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("downloads the one BEO and opens the GA group with the short message copied", () => {
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  const writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  render(<VisitsPage visits={visits()} today={today} gaGroup="https://chat.whatsapp.com/AbCdEf1234567890" openId="v1" />);
  const sheet = within(screen.getByRole("dialog", { name: "Kunjungan PT Maju Bersama" }));
  expect(sheet.queryByRole("button", { name: /penyedia/ })).toBeNull();
  fireEvent.click(sheet.getByRole("button", { name: "Unduh BEO" }));
  expect(click).toHaveBeenCalledTimes(1);
  expect(screen.getAllByText(/BEO diunduh/).length).toBeGreaterThan(0);
  expect(sheet.getByLabelText("Isi pesan untuk tim GA").textContent).toContain("Cek detailnya di aplikasi Hosting:");
  const whatsapp = sheet.getByRole("link", { name: "Buka grup GA" }) as HTMLAnchorElement;
  expect(whatsapp.href).toBe("https://chat.whatsapp.com/AbCdEf1234567890");
  fireEvent.click(whatsapp);
  expect(writeText).toHaveBeenCalledTimes(1);
  click.mockRestore();
});

it("shows people and companies, how often they came, and every visit of one person", () => {
  render(<GuestsPage visits={visits()} today={today} />);
  const table = within(screen.getByRole("table"));
  expect(table.getByText("Ibu Maya Contoh")).toBeTruthy();
  expect(table.getAllByText("1 kali").length).toBe(2); // Maya and Rudi came once, to Bank Contoh
  fireEvent.click(screen.getByRole("button", { name: "Perusahaan 1" }));
  expect(within(screen.getByRole("table")).queryByText("Ibu Maya Contoh")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Semua/ }));
  fireEvent.click(screen.getByRole("button", { name: "Buka Ibu Maya Contoh" }));
  const sheet = within(screen.getByRole("dialog", { name: "Ibu Maya Contoh" }));
  expect(sheet.getByText("Butuh kursi tanpa tangga")).toBeTruthy(); // carried into the next visit
  expect(sheet.getByText("Bapak Rudi Contoh")).toBeTruthy(); // from the same company
  expect(sheet.getByRole("link", { name: "Kunjungan Bank Contoh" })).toBeTruthy();
});

it("opens a person straight from a link", () => {
  const key = "orang:6281200000001";
  render(<GuestsPage visits={visits()} today={today} openKey={key} />);
  expect(screen.getByRole("dialog", { name: "Bapak Andi Contoh" })).toBeTruthy();
});

it("sums up the week and lists what needs attention, each a link into its visit", () => {
  render(<HostingOverview visits={visits()} today={today} />);
  expect(screen.getByRole("heading", { name: "Perlu perhatian", level: 2 })).toBeTruthy();
  const card = within(screen.getByRole("heading", { name: "Perlu perhatian", level: 2 }).closest("section") as HTMLElement);
  const link = card.getByRole("link", { name: "Kunjungan PT Maju Bersama" }) as HTMLAnchorElement;
  expect(link.getAttribute("href")).toBe("/dev-preview/hosting-admin?bagian=kunjungan&id=v1");
});

it("edits the lists and the GA group, and says admin access follows the job", () => {
  render(<HostingSettings initial={DEFAULT_OPTIONS} />);
  const relations = within(screen.getByRole("heading", { name: "Hubungan dengan Werkudara" }).closest("section") as HTMLElement);
  fireEvent.click(relations.getByRole("button", { name: "Hapus Rekanan" }));
  fireEvent.change(relations.getByLabelText("Pilihan baru"), { target: { value: "Investor" } });
  fireEvent.click(relations.getByRole("button", { name: "Tambah" }));
  fireEvent.click(relations.getByRole("button", { name: "Simpan" }));
  expect(screen.getByRole("status").textContent).toContain("Pilihan hubungan disimpan.");
  fireEvent.change(screen.getByLabelText("Link grup"), { target: { value: "123" } });
  expect(screen.getByText("Link grup WhatsApp diawali https://chat.whatsapp.com/")).toBeTruthy();
  expect(screen.getByText(/muncul sendiri untuk karyawan yang jabatannya HR atau General Affair/)).toBeTruthy();
});

it("keeps Pengaturan on the server in the real Admin, shows the real managers and no made-up names, and points its links at /admin/hosting", async () => {
  const saveOptions = vi.fn(async (next: typeof DEFAULT_OPTIONS) => next);
  render(<HostingAdminLinks base="/admin/hosting">
    <HostingSettings initial={DEFAULT_OPTIONS} saveOptions={saveOptions} managers={[{ name: "Raka Pratama", job: "General Affair" }]} />
  </HostingAdminLinks>);
  expect(screen.getByText("Raka Pratama")).toBeTruthy();
  expect(screen.queryByText("Rani Contoh")).toBeNull();
  fireEvent.change(screen.getByLabelText("Link grup"), { target: { value: "https://chat.whatsapp.com/ABCdef1234567" } });
  fireEvent.click(within(screen.getByRole("heading", { name: "Grup WhatsApp GA" }).closest("section") as HTMLElement).getByRole("button", { name: "Simpan" }));
  expect(await screen.findByText("Grup GA disimpan.")).toBeTruthy();
  expect(saveOptions).toHaveBeenCalledWith({ ...DEFAULT_OPTIONS, gaGroup: "https://chat.whatsapp.com/ABCdef1234567" });
  expect(screen.queryByText(/Prototipe/)).toBeNull();
  expect(hostingAdminHref("kunjungan", "&id=v1", "/admin/hosting")).toBe("/admin/hosting?bagian=kunjungan&id=v1");
});

it("says so when no one has the Admin menu yet, instead of inventing someone", () => {
  render(<HostingSettings initial={DEFAULT_OPTIONS} saveOptions={async next => next} managers={[]} />);
  expect(screen.getByText(/Belum ada\. Isi jabatan HR/)).toBeTruthy();
});

it("ticks the rooms of the office floor plan and keeps the meal options, sending both to the server", async () => {
  const saveOptions = vi.fn(async (next: typeof DEFAULT_OPTIONS) => next);
  render(<HostingSettings initial={{ ...DEFAULT_OPTIONS, venueRooms: ["r-vasuki"] }} rooms={SAMPLE_ROOMS} saveOptions={saveOptions} managers={[]} />);
  const rooms = within(screen.getByRole("heading", { name: "Ruang dari denah" }).closest("section") as HTMLElement);
  expect((rooms.getByRole("checkbox", { name: /^Vasuki/ }) as HTMLInputElement).checked).toBe(true);
  expect(rooms.getByRole("link", { name: /Ubah ruang dan denah di Admin WAM/ }).getAttribute("href")).toBe("/admin/wam/ruang");
  fireEvent.click(rooms.getByRole("checkbox", { name: /^Limasan/ }));
  fireEvent.click(rooms.getByRole("button", { name: "Simpan" }));
  expect(await screen.findByText("Ruang dari denah disimpan.")).toBeTruthy();
  // in the plan's order, whatever order they were ticked in
  expect(saveOptions).toHaveBeenLastCalledWith(expect.objectContaining({ venueRooms: ["r-limasan", "r-vasuki"] }));

  const meals = within(screen.getByRole("heading", { name: "Makanan" }).closest("section") as HTMLElement);
  expect(meals.queryByRole("button", { name: "Hapus Tanpa makanan" })).toBeNull();
  fireEvent.change(meals.getAllByLabelText("Nama")[0], { target: { value: "Tidak dijamu" } });
  fireEvent.click(meals.getByRole("button", { name: "Tambah pilihan" }));
  fireEvent.change(meals.getAllByLabelText("Nama").at(-1)!, { target: { value: "Coffee break" } });
  expect(meals.getByText("Ada dua pilihan dengan nama yang sama.")).toBeTruthy();
  fireEvent.change(meals.getAllByLabelText("Nama").at(-1)!, { target: { value: "Makan malam" } });
  fireEvent.click(meals.getByRole("button", { name: "Simpan" }));
  expect(await screen.findByText("Pilihan makanan disimpan.")).toBeTruthy();
  const kept = saveOptions.mock.lastCall![0].meals;
  expect(kept[0]).toMatchObject({ key: "tidak", name: "Tidak dijamu" });
  expect(kept.at(-1)).toEqual({ key: "makan-malam", name: "Makan malam", description: "" });
});
