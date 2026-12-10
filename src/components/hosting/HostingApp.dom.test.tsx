import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderIn } from "@/components/hr/test-lang";
import { HostingApp } from "./HostingApp";

/* Hosting's prototype (8 Dec 2026): made-up visits, kept in memory. */
beforeEach(() => { window.scrollTo = vi.fn(); });
afterEach(cleanup);
const app = () => renderIn("id", <HostingApp />);
/** A visit's card on the home: the "next" card for the first one, else the list card (the to-do row of the same visit comes before it). */
const openVisit = (title: string) => fireEvent.click(screen.getAllByRole("button", { name: new RegExp(`^(Kunjungan berikutnya: )?${title}`) }).at(-1)!);
const open = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

it("opens on the person's own visits, what to do, a calendar and the next visits by day, with no bottom menu", () => {
  app();
  expect(screen.getByRole("heading", { name: "Halo, Dita" })).toBeTruthy();
  expect(screen.queryByRole("navigation", { name: "Menu utama" })).toBeNull();
  // The person's own visits first, marked as theirs (Dita has two this month and one in January).
  const own = within(screen.getByRole("region", { name: /^Kunjunganmu/ }));
  expect(own.getAllByRole("button").map(button => button.textContent)).toEqual([
    expect.stringContaining("Kunjungan PT Maju Bersama"), expect.stringContaining("Studi banding Dinas Pariwisata"), expect.stringContaining("Kick-off acara tahunan PT Arta Contoh"),
  ]);
  expect(own.queryByText("Tur kantor Universitas Contoh")).toBeNull();
  // What still needs doing.
  const todo = within(screen.getByRole("region", { name: "Perlu dikerjakan" }));
  expect(todo.getAllByText("Beri tahu tim GA").length).toBeGreaterThan(0);
  expect(todo.getAllByText("Kunjungan PT Maju Bersama")).toHaveLength(1);
  expect(todo.getAllByRole("button")).toHaveLength(2);
  // The next five visits, the person's own and the others' together, grouped by day.
  const list = within(screen.getByRole("region", { name: "Kunjungan yang akan datang" }));
  expect(list.getAllByRole("heading", { level: 3 }).map(heading => heading.textContent)).toEqual(["Hari iniSel, 8 Des", "Kam, 10 Des", "Sab, 12 Des", "Sel, 15 Des"]);
  const today = within(list.getByRole("region", { name: "Hari ini, Sel, 8 Des" }));
  expect(today.getByRole("button", { name: /^Rapat vendor katering/ }).textContent).toContain("Sinta Contoh");
  const thursday = within(list.getByRole("region", { name: "Kam, 10 Des" }));
  expect(thursday.getAllByRole("button")).toHaveLength(2);
  expect(thursday.getByRole("button", { name: /^Kunjungan PT Maju Bersama/ }).textContent).toContain("Kamu");
  expect(thursday.getByRole("button", { name: /^Kunjungan Komunitas Fotografi Contoh/ }).textContent).not.toContain("Kamu");
  expect(list.getByRole("button", { name: /^Tur kantor Universitas Contoh/ }).textContent).toContain("Raka Contoh");
  expect(list.getAllByRole("button", { name: /^(?!Lihat semua)/ })).toHaveLength(5);
  // The one action floats and is always at hand.
  expect(screen.getByRole("button", { name: "Kunjungan baru" })).toBeTruthy();
});

it("marks each day of the month with the person's visits and others', and lists a day's visits when it is tapped", () => {
  app();
  const calendar = within(screen.getByRole("region", { name: "Desember 2026" }));
  expect(calendar.getByText("Kunjunganmu")).toBeTruthy();
  expect(calendar.getByText("Orang lain")).toBeTruthy();
  expect(calendar.getByRole("button", { name: "Kam, 10 Des: 1 kunjunganmu, 1 kunjungan orang lain" })).toBeTruthy();
  expect(calendar.getByRole("button", { name: "Sab, 12 Des: 1 kunjungan orang lain" })).toBeTruthy();
  expect(calendar.getByRole("button", { name: /^Sel, 8 Des/ }).getAttribute("aria-current")).toBe("date");
  // days gone by cannot be picked, nor the month before
  expect((calendar.getByRole("button", { name: /^Sen, 7 Des/ }) as HTMLButtonElement).disabled).toBe(true);
  expect((calendar.getByRole("button", { name: "Bulan sebelumnya" }) as HTMLButtonElement).disabled).toBe(true);

  // a tap lists that day only; a second tap or Semua goes back to the next visits
  const day = calendar.getByRole("button", { name: /^Sel, 15 Des/ });
  fireEvent.click(day);
  expect(day.getAttribute("aria-pressed")).toBe("true");
  const picked = within(screen.getByRole("region", { name: "Kunjungan Sel, 15 Des" }));
  expect(picked.getAllByRole("button", { name: /^(Studi banding|Audit klien)/ })).toHaveLength(2);
  expect(screen.queryByRole("region", { name: "Kunjungan yang akan datang" })).toBeNull();
  fireEvent.click(picked.getByRole("button", { name: "Semua" }));
  expect(screen.getByRole("region", { name: "Kunjungan yang akan datang" })).toBeTruthy();
  fireEvent.click(calendar.getByRole("button", { name: /^Rab, 16 Des/ }));
  expect(screen.getByText("Tidak ada kunjungan di tanggal ini.")).toBeTruthy();
  fireEvent.click(calendar.getByRole("button", { name: /^Rab, 16 Des/ }));
  expect(screen.getByRole("region", { name: "Kunjungan yang akan datang" })).toBeTruthy();

  // the next month by the arrow (or a swipe), with the person's own visit in it
  fireEvent.click(calendar.getByRole("button", { name: "Bulan berikutnya" }));
  const january = within(screen.getByRole("region", { name: "Januari 2027" }));
  expect(january.getByRole("button", { name: "Rab, 6 Jan: 1 kunjunganmu" })).toBeTruthy();
  const grid = screen.getByRole("group", { name: "Hari di Januari 2027" });
  fireEvent.touchStart(grid, { touches: [{ clientX: 40, clientY: 100 }] });
  fireEvent.touchEnd(grid, { changedTouches: [{ clientX: 220, clientY: 104 }] });
  expect(screen.getByRole("region", { name: "Desember 2026" })).toBeTruthy();
});

it("keeps the picked day after a visit is opened and closed", () => {
  app();
  fireEvent.click(screen.getByRole("button", { name: /^Kam, 10 Des/ }));
  fireEvent.click(within(screen.getByRole("region", { name: "Kunjungan Kam, 10 Des" })).getByRole("button", { name: /^Kunjungan Komunitas Fotografi Contoh/ }));
  expect(screen.getByText(/Dibuat oleh Bima Contoh/)).toBeTruthy();
  open("Kembali");
  expect(screen.getByRole("region", { name: "Kunjungan Kam, 10 Des" })).toBeTruthy();
});

it("opens every visit to come on a screen of its own, grouped by day, all or only the person's own", () => {
  app();
  open("Lihat semua (8)");
  expect(screen.getByRole("heading", { name: "Akan datang" })).toBeTruthy();
  const days = screen.getAllByRole("heading", { level: 3 }).map(heading => heading.textContent);
  expect(days).toEqual(["Hari iniSel, 8 Des", "Kam, 10 Des", "Sab, 12 Des", "Sel, 15 Des", "Sel, 22 Des", "Rab, 6 Jan"]);
  fireEvent.click(screen.getByRole("button", { name: /^Kunjunganmu/ }));
  expect(screen.getAllByText("Kamu")).toHaveLength(3);
  expect(screen.queryByText("Kunjungan Sekolah Contoh")).toBeNull();
  open("Kembali");
  expect(screen.getByRole("heading", { name: "Halo, Dita" })).toBeTruthy();
});

it("lets the person pick Terang or Gelap in Akun, kept in the cookie WG People shares", () => {
  app();
  open(/^Akun/);
  expect(screen.getByRole("button", { name: "Terang" }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Gelap" }));
  expect(screen.getByRole("button", { name: "Gelap" }).getAttribute("aria-pressed")).toBe("true");
  expect(document.cookie).toContain("wg_tema=gelap");
  document.cookie = "wg_tema=; max-age=0; path=/";
});

it("keeps the finished visits under Riwayat, in the header's corner", () => {
  app();
  expect(screen.queryByText("Kunjungan Bank Contoh")).toBeNull();
  open("Riwayat");
  expect(screen.getByRole("heading", { name: "Riwayat" })).toBeTruthy();
  expect(screen.getByRole("button", { name: /^Kunjungan Bank Contoh/ })).toBeTruthy();
  expect(screen.getByText(/dari \d+ hadir/)).toBeTruthy();
  open("Kembali");
  expect(screen.getByRole("heading", { name: "Halo, Dita" })).toBeTruthy();
});

it("makes a visit from the event and one guest only, with the office and the maker filled in", () => {
  app();
  fireEvent.click(screen.getByRole("button", { name: "Kunjungan baru" }));
  const make = screen.getByRole("button", { name: "Buat" }) as HTMLButtonElement;
  expect(make.disabled).toBe(true);
  expect(screen.getByText(/Masih perlu: nama acara, tanggal, satu tamu/)).toBeTruthy();
  // Shown in the form's own line and again in the miniature of the page.
  expect(screen.getAllByText("Kantor Werkudara").length).toBeGreaterThan(0);
  fireEvent.change(screen.getByLabelText("Nama acara"), { target: { value: "Kunjungan CV Contoh" } });
  fireEvent.change(screen.getByLabelText("Tanggal"), { target: { value: "2026-12-18" } });
  fireEvent.change(screen.getByLabelText("Nama"), { target: { value: "Ibu Tari" } });
  fireEvent.change(screen.getByLabelText("Nomor WhatsApp"), { target: { value: "123" } });
  expect(screen.getByText("Nomor HP dengan awalan 08 atau +62.")).toBeTruthy();
  expect(make.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Nomor WhatsApp"), { target: { value: "0812 0000 0099" } });
  expect(make.disabled).toBe(false);
  fireEvent.click(make);

  // The send step: the message is ready as a WhatsApp link, and a tap counts the guest as sent.
  expect(screen.getByRole("heading", { name: "Kunjungan dibuat" })).toBeTruthy();
  const send = screen.getByRole("link", { name: "Kirim ke Ibu Tari lewat WhatsApp" }) as HTMLAnchorElement;
  expect(send.href).toMatch(/^https:\/\/wa\.me\/6281200000099\?text=/);
  expect(decodeURIComponent(send.href)).toContain("Kunjungan CV Contoh");
  const step = within(screen.getByRole("dialog", { name: "Kunjungan dibuat" }));
  expect(step.getByText("Belum dikirim")).toBeTruthy();
  fireEvent.click(send);
  expect(step.getByText("Terkirim")).toBeTruthy();

  fireEvent.click(screen.getByRole("button", { name: "Selesai" }));
  expect(screen.getByRole("heading", { name: "Kunjungan CV Contoh" })).toBeTruthy();
  expect(screen.getByText("Terkirim ke 1 tamu")).toBeTruthy();
});

it("sends to the next guest who has not got it, one by one", () => {
  app();
  openVisit("Kunjungan PT Maju Bersama");
  expect(screen.getByText("2 dari 3 terkirim")).toBeTruthy();
  const next = screen.getByRole("link", { name: "Kirim ke Bapak Budi Contoh" });
  fireEvent.click(next);
  expect(screen.getByText("Terkirim ke 3 tamu")).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Kirim ke Bapak Budi Contoh" })).toBeNull();
});

it("shows someone else's visit without ways to change it", () => {
  app();
  fireEvent.click(screen.getByRole("button", { name: /^Tur kantor Universitas Contoh/ }));
  expect(screen.getByText(/Dibuat oleh Raka Contoh/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Ubah" })).toBeNull();
  expect(screen.queryByRole("link", { name: /lewat WhatsApp/ })).toBeNull();
  expect(screen.queryByText("Batalkan kunjungan")).toBeNull();
});

it("keeps the optional parts optional: extras can be filled in later and show on the page", () => {
  app();
  openVisit("Studi banding Dinas Pariwisata");
  expect(screen.getAllByText("Belum diisi").length).toBeGreaterThan(0);
  fireEvent.click(screen.getByText("Tujuan kunjungan"));
  const sheet = screen.getByRole("dialog", { name: "Tambahan" });
  fireEvent.change(within(sheet).getByLabelText("Tujuan kunjungan"), { target: { value: "Studi banding layanan tamu" } });
  // each meal option with the line that says what it is (10 Dec 2026)
  expect(within(sheet).getByRole("radio", { name: /^Breakfast/ }).closest("label")?.textContent).toContain("Sarapan sebelum acara dimulai.");
  fireEvent.click(within(sheet).getByRole("radio", { name: /^Makan siang/ }));
  fireEvent.change(within(sheet).getByLabelText("Pendamping tamu"), { target: { value: "2 orang panitia" } });
  fireEvent.click(within(sheet).getByRole("button", { name: "Pertama kali" }));
  fireEvent.click(within(sheet).getByRole("button", { name: "Simpan" }));
  expect(screen.getByText("Studi banding layanan tamu")).toBeTruthy();
  expect(screen.getByText("2 orang panitia")).toBeTruthy();
  expect(screen.getByText("Ya")).toBeTruthy();
  expect(screen.getByText("Makan siang")).toBeTruthy();
});

it("fills the longer detail by section: pick a relation, write the agenda, and it counts as filled", () => {
  app();
  openVisit("Studi banding Dinas Pariwisata");
  const rows = within(screen.getByRole("region", { name: /Detail untuk tim GA/ }));
  expect(rows.getAllByText("Belum diisi")).toHaveLength(3);
  fireEvent.click(rows.getByText("Latar kunjungan"));
  const sheet = screen.getByRole("dialog", { name: "Latar kunjungan" });
  fireEvent.click(within(sheet).getByRole("button", { name: "Partner" }));
  expect((within(sheet).getByLabelText("Hubungan dengan Werkudara") as HTMLInputElement).value).toBe("Partner");
  fireEvent.change(within(sheet).getByLabelText("Agenda yang dibahas"), { target: { value: "Studi banding layanan tamu" } });
  fireEvent.click(within(sheet).getByRole("button", { name: "Simpan" }));
  expect(screen.getByText("2 dari 4 terisi")).toBeTruthy();
  // The message to GA stays short: the detail is read in the app, not pasted into WhatsApp.
  fireEvent.click(screen.getByText("Kirim info hosting ke GA"));
  const message = screen.getByLabelText("Pesan untuk GA").textContent ?? "";
  expect(message).toContain("Cek detailnya di aplikasi Hosting:");
  expect(message).not.toContain("Studi banding layanan tamu");
});

it("puts the invitations in one card: a word, one bar, the guests as one line that opens a dialog, and the page that opens its detail", () => {
  app();
  openVisit("Kunjungan PT Maju Bersama");
  const card = within(screen.getByRole("region", { name: "Undangan" }));
  expect(card.getByText("2 dari 3 terkirim")).toBeTruthy();
  expect(card.getByRole("img", { name: "1 belum dikirim, 1 terkirim, 1 dibuka" })).toBeTruthy();
  // Three guests are one line with the total; their names are in the dialog.
  expect(screen.queryByText("Ibu Sari Contoh")).toBeNull();
  fireEvent.click(card.getByRole("button", { name: /^Tamu: 3 tamu/ }));
  const dialog = within(screen.getByRole("dialog", { name: "Tamu (3)" }));
  expect(dialog.getByText("Ibu Sari Contoh")).toBeTruthy();
  expect(dialog.getByText("Bapak Budi Contoh")).toBeTruthy();
  fireEvent.click(dialog.getByRole("link", { name: "Kirim ke Bapak Budi Contoh lewat WhatsApp" }));
  expect(dialog.queryByText("Belum dikirim")).toBeNull();
  fireEvent.click(dialog.getByRole("button", { name: "Tutup" }));
  // The page of the invitation opens what was chosen.
  fireEvent.click(card.getByRole("button", { name: /^Halaman undangan: Undangan lengkap/ }));
  const page = within(screen.getByRole("dialog", { name: "Undangan lengkap" }));
  expect(page.getByLabelText("Contoh pesan untuk tamu").textContent).toContain("Halo Bapak Andi Contoh");
});

it("can list the guests by company: the company, one contact number, and how many people (the last two optional)", () => {
  app();
  fireEvent.click(screen.getByRole("button", { name: "Kunjungan baru" }));
  fireEvent.change(screen.getByLabelText("Nama acara"), { target: { value: "Studi banding PT Contoh" } });
  fireEvent.change(screen.getByLabelText("Tanggal"), { target: { value: "2026-12-20" } });
  fireEvent.click(screen.getByRole("button", { name: "Per perusahaan" }));
  expect(screen.getByText(/Masih perlu: satu perusahaan/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Nama perusahaan"), { target: { value: "PT Contoh Abadi" } });
  fireEvent.change(screen.getByLabelText("Nomor WhatsApp kontak"), { target: { value: "0812 0000 0123" } });
  fireEvent.change(screen.getByLabelText("Jumlah orang"), { target: { value: "8" } });
  fireEvent.change(screen.getByLabelText("Nama kontak"), { target: { value: "Ibu Wulan" } });
  fireEvent.click(screen.getByRole("button", { name: "Buat" }));
  const send = screen.getByRole("link", { name: "Kirim ke PT Contoh Abadi lewat WhatsApp" }) as HTMLAnchorElement;
  const text = decodeURIComponent(send.href);
  expect(text).toContain("Halo Ibu Wulan");
  expect(text).toContain("PT Contoh Abadi (8 orang)");
  const step = within(screen.getByRole("dialog", { name: "Kunjungan dibuat" }));
  expect(step.getByText("Ibu Wulan · 8 orang · 0812 0000 0123")).toBeTruthy();
});

it("a company visit says Perusahaan where a person visit says Tamu", () => {
  app();
  openVisit("Studi banding Dinas Pariwisata");
  const card = within(screen.getByRole("region", { name: "Undangan" }));
  expect(card.getByText("Perusahaan")).toBeTruthy();
  fireEvent.click(card.getByRole("button", { name: /^Perusahaan: Dinas Pariwisata Contoh/ }));
  const dialog = within(screen.getByRole("dialog", { name: "Perusahaan (1)" }));
  expect(dialog.getByText("Dinas Pariwisata Contoh")).toBeTruthy();
  expect(dialog.getByText("Ibu Rina Contoh · 6 orang · 0812 0000 0004")).toBeTruthy();
  expect(dialog.getByRole("button", { name: "Tambah" })).toBeTruthy();
});

it("writes a short message to GA, with the detail left to the app, shows it first, and sends it by WhatsApp", () => {
  app();
  openVisit("Kunjungan PT Maju Bersama");
  expect(screen.getByText("Kirim info hosting ke GA")).toBeTruthy();
  const row = screen.getByText("Kirim info hosting ke GA").closest("li") as HTMLElement;
  expect(within(row).getByText("Belum")).toBeTruthy();
  fireEvent.click(screen.getByText("Kirim info hosting ke GA"));
  const sheet = within(screen.getByRole("dialog", { name: "Info untuk GA" }));
  const text = sheet.getByLabelText("Pesan untuk GA").textContent ?? "";
  expect(text).toContain("mohon dibantu hosting untuk Kunjungan PT Maju Bersama");
  expect(text).toContain("PIC: Dita Contoh");
  expect(text).toContain("10.00 - 11.30 · 3 tamu");
  expect(text).toContain("Cek detailnya di aplikasi Hosting:");
  expect(text).not.toContain("Guest Profile");
  const send = sheet.getByRole("link", { name: /Kirim ke GA lewat WhatsApp/ }) as HTMLAnchorElement;
  expect(send.href.startsWith("https://wa.me/?text=")).toBe(true);
  fireEvent.click(send);
  fireEvent.click(sheet.getByRole("button", { name: "Tutup" }));
  expect(screen.getByText("Sudah dibuka di WhatsApp")).toBeTruthy();
});

it("says what GA cannot know yet, but still lets it be sent", () => {
  app();
  openVisit("Studi banding Dinas Pariwisata");
  fireEvent.click(screen.getByText("Kirim info hosting ke GA"));
  const sheet = within(screen.getByRole("dialog", { name: "Info untuk GA" }));
  expect(sheet.getByRole("status").textContent).toContain("Belum diisi: pendamping, tujuan, kunjungan pertama, makanan");
  expect(sheet.getByRole("link", { name: /Kirim ke GA lewat WhatsApp/ })).toBeTruthy();
});

it("lets the visit be made with the guide, the full invitation or no mini site, each shown as a miniature", () => {
  app();
  fireEvent.click(screen.getByRole("button", { name: "Kunjungan baru" }));
  const sheet = within(screen.getByRole("dialog", { name: "Kunjungan baru" }));
  const choices = within(sheet.getByRole("radiogroup", { name: /Halaman undangan/ }));
  expect(choices.getByRole("radio", { name: /Panduan/ }).getAttribute("aria-checked")).toBe("true");
  expect(sheet.getByRole("img", { name: /Panduan ke Werkudara yang sudah ada, sama untuk semua tamu/ })).toBeTruthy();
  fireEvent.click(choices.getByRole("radio", { name: /Lengkap/ }));
  expect(sheet.getByRole("img", { name: /Undangan lengkap dari data kunjungan/ })).toBeTruthy();
  fireEvent.click(choices.getByRole("radio", { name: /Tanpa/ }));
  expect(sheet.getByRole("img", { name: /Tanpa halaman: tamu hanya menerima teks WhatsApp/ })).toBeTruthy();
  fireEvent.change(sheet.getByLabelText("Nama acara"), { target: { value: "Kunjungan CV Contoh" } });
  fireEvent.change(sheet.getByLabelText("Tanggal"), { target: { value: "2026-12-18" } });
  fireEvent.change(sheet.getByLabelText("Nama"), { target: { value: "Ibu Tari" } });
  fireEvent.change(sheet.getByLabelText("Nomor WhatsApp"), { target: { value: "0812 0000 0077" } });
  fireEvent.click(sheet.getByRole("button", { name: "Buat" }));
  const send = screen.getByRole("link", { name: /Kirim ke Ibu Tari/ }) as HTMLAnchorElement;
  expect(decodeURIComponent(send.href)).not.toContain("journey.example");
  fireEvent.click(screen.getByRole("button", { name: "Selesai" }));
  expect(screen.getByText("Tanpa minisite")).toBeTruthy();
  const card = within(screen.getByRole("region", { name: "Undangan" }));
  expect(card.queryByText("Dibuka")).toBeNull();
});

it("shows Admin only to GA/HR, who download the BEO and keep the lists", async () => {
  window.URL.createObjectURL = vi.fn(() => "blob:beo");
  window.URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  app();
  open("Akun Dita Contoh");
  expect(screen.queryByRole("button", { name: /Admin Hosting/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "HR & General Affair" })); // the job decides, nobody is added by hand
  expect(screen.getByText(/jadi Admin muncul otomatis/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Admin Hosting/ }));

  // every visit, other people's too, with whether GA has been told
  expect(screen.getByText("Tur kantor Universitas Contoh")).toBeTruthy();
  expect(screen.getAllByText("GA belum diberi tahu").length).toBeGreaterThan(0);
  openVisit("Kunjungan PT Maju Bersama");
  fireEvent.click(screen.getByRole("button", { name: /Unduh BEO/ }));
  expect(click).toHaveBeenCalledTimes(1);
  // said twice on purpose: on screen, and for a screen reader
  expect(screen.getAllByText(/BEO diunduh \(beo-kunjungan-pt-maju-bersama\.txt\)/)).toHaveLength(2);

  // a room added here is offered when a visit's detail is filled in
  fireEvent.click(screen.getByRole("button", { name: "Pengaturan" }));
  fireEvent.click(screen.getByText("Tempat di luar denah"));
  const lists = within(screen.getByRole("dialog", { name: "Tempat di luar denah" }));
  fireEvent.change(lists.getByLabelText("Pilihan baru"), { target: { value: "Joglo" } });
  fireEvent.click(lists.getByRole("button", { name: "Tambah" }));
  fireEvent.click(lists.getByRole("button", { name: "Simpan" }));
  expect(screen.getByText("2 pilihan")).toBeTruthy();
  open("Kembali"); // Admin, then the account
  open("Kembali");
  openVisit("Kunjungan PT Maju Bersama");
  fireEvent.click(screen.getByText("Ruang dan perlengkapan"));
  // beside the rooms of the plan, the places outside it; Limasan is a room of the plan, so it is not offered twice
  const roomSheet = within(screen.getByRole("dialog", { name: "Ruang dan perlengkapan" }));
  expect(await roomSheet.findByRole("button", { name: "Joglo" })).toBeTruthy();
  expect(within(roomSheet.getByRole("group", { name: "Tempat lain" })).queryByRole("button", { name: "Limasan" })).toBeNull();
  click.mockRestore();
});

it("opens the GA group the admin has set, and copies the message first because a group link cannot carry it", async () => {
  const writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  app();
  open("Akun Dita Contoh");
  fireEvent.click(screen.getByRole("button", { name: "HR & General Affair" }));
  fireEvent.click(screen.getByRole("button", { name: /Admin Hosting/ }));
  fireEvent.click(screen.getByRole("button", { name: "Pengaturan" }));
  fireEvent.click(screen.getByText("Grup WhatsApp GA"));
  const sheet = within(screen.getByRole("dialog", { name: "Grup WhatsApp GA" }));
  fireEvent.change(sheet.getByLabelText("Link grup"), { target: { value: "0812 0000 0099" } });
  expect((sheet.getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(sheet.getByLabelText("Link grup"), { target: { value: "https://chat.whatsapp.com/AbCdEf1234567890" } });
  fireEvent.click(sheet.getByRole("button", { name: "Simpan" }));
  open("Kembali");
  open("Kembali");
  openVisit("Kunjungan PT Maju Bersama");
  fireEvent.click(screen.getByText("Kirim info hosting ke GA"));
  const send = screen.getByRole("link", { name: /Kirim ke grup GA/ }) as HTMLAnchorElement;
  expect(send.href).toBe("https://chat.whatsapp.com/AbCdEf1234567890");
  fireEvent.click(send);
  expect(writeText).toHaveBeenCalledTimes(1);
  expect((writeText.mock.calls[0] as unknown as [string])[0]).toContain("Cek detailnya di aplikasi Hosting:");
});

it("shows the page as the visit typed so far, at the end of the form, and its detail with the message the guest gets", () => {
  app();
  fireEvent.click(screen.getByRole("button", { name: "Kunjungan baru" }));
  const sheet = within(screen.getByRole("dialog", { name: "Kunjungan baru" }));
  // After the guests, so the rest of the form is already filled in when it is looked at.
  const headings = sheet.getAllByRole("heading", { level: 3 }).map(heading => heading.textContent);
  expect(headings).toEqual(["Acara", "Tamu", "Halaman undangan"]);
  fireEvent.change(sheet.getByLabelText("Nama acara"), { target: { value: "Kunjungan CV Contoh" } });
  fireEvent.change(sheet.getByLabelText("Tanggal"), { target: { value: "2026-12-18" } });
  fireEvent.change(sheet.getByLabelText("Nama"), { target: { value: "Ibu Tari" } });
  // The guide is the page as it is: no visit data in it. The full page is built from what is typed.
  expect(sheet.getByRole("img", { name: /Your Visit to Werkudara/ }).getAttribute("aria-label")).not.toContain("Kunjungan CV Contoh");
  fireEvent.click(sheet.getByRole("radio", { name: /Lengkap/ }));
  expect(sheet.getByRole("img", { name: /Kunjungan CV Contoh, Jum, 18 Des/ })).toBeTruthy();
  // The detail link sits under the miniature and opens the choice that is shown.
  fireEvent.click(sheet.getByRole("button", { name: "Lihat detail undangan lengkap" }));
  const detail = within(screen.getByRole("dialog", { name: "Undangan lengkap" }));
  expect(detail.getByLabelText("Contoh pesan untuk tamu").textContent).toContain("Halo Ibu Tari");
  expect(detail.getByLabelText("Contoh pesan untuk tamu").textContent).toContain("https://journey.example/u/");
  fireEvent.click(detail.getByRole("button", { name: "Kembali" }));
  // Back in the form with what was typed still there, and the choice kept.
  const back = within(screen.getByRole("dialog", { name: "Kunjungan baru" }));
  expect((back.getByLabelText("Nama acara") as HTMLInputElement).value).toBe("Kunjungan CV Contoh");
  expect(back.getByRole("radio", { name: /Lengkap/ }).getAttribute("aria-checked")).toBe("true");
  // The detail of "Tanpa" says there is no link.
  fireEvent.click(back.getByRole("radio", { name: /Tanpa/ }));
  fireEvent.click(back.getByRole("button", { name: "Lihat detail tanpa minisite" }));
  const none = within(screen.getByRole("dialog", { name: "Tanpa minisite" }));
  expect(none.getByLabelText("Contoh pesan untuk tamu").textContent).not.toContain("journey.example");
  fireEvent.click(none.getByRole("button", { name: "Kembali" }));
  expect(screen.getByRole("dialog", { name: "Kunjungan baru" })).toBeTruthy();
});

it("recognises a returning guest while the name is typed, and does not ask for what is known", () => {
  app();
  fireEvent.click(screen.getByRole("button", { name: "Kunjungan baru" }));
  const sheet = within(screen.getByRole("dialog", { name: "Kunjungan baru" }));
  fireEvent.change(sheet.getByLabelText("Nama"), { target: { value: "may" } });
  const offer = within(sheet.getByRole("list", { name: "Tamu yang pernah berkunjung" }));
  expect(offer.getByText("Ibu Maya Contoh")).toBeTruthy();
  expect(offer.getByText(/Bank Contoh · 1 kali berkunjung, terakhir Rab, 2 Des/)).toBeTruthy();
  fireEvent.click(offer.getByRole("button", { name: /Ibu Maya Contoh/ }));
  expect((sheet.getByLabelText("Nama") as HTMLInputElement).value).toBe("Ibu Maya Contoh");
  expect((sheet.getByLabelText("Nomor WhatsApp") as HTMLInputElement).value).toBe("0812 0000 0010");
  expect(sheet.queryByRole("list", { name: "Tamu yang pernah berkunjung" })).toBeNull();
  expect(sheet.getByRole("status").textContent).toContain("perusahaan, hubungan, kunjungan pertama, selera, kenyamanan, riwayat");
  fireEvent.change(sheet.getByLabelText("Nama acara"), { target: { value: "Kunjungan Bank Contoh lagi" } });
  fireEvent.change(sheet.getByLabelText("Tanggal"), { target: { value: "2026-12-22" } });
  fireEvent.click(sheet.getByRole("button", { name: "Buat" }));
  fireEvent.click(screen.getByRole("button", { name: "Selesai" }));
  expect(screen.getAllByText("Bank Contoh").length).toBeGreaterThan(0); // the company, already there (and under the name on the TV preview)
  expect(screen.getByText("Tidak")).toBeTruthy(); // not the first visit
  const detail = within(screen.getByRole("region", { name: /Detail untuk tim GA/ }));
  expect(detail.getByText("Lengkap", { exact: false })).toBeTruthy();
});

it("shows the lobby TV's welcome and thank-you for a visit, and lets its maker change them", () => {
  app();
  openVisit("Kunjungan PT Maju Bersama");
  const tv = within(screen.getByRole("region", { name: "Layar TV di lobi" }));
  expect(tv.getByRole("img", { name: /Sambutan untuk Bapak Andi Contoh, Ibu Sari Contoh dan 1 lainnya/ })).toBeTruthy();
  expect(tv.getByRole("img", { name: /Terima kasih untuk/ })).toBeTruthy();
  // Outside the sheet it says when each screen is on the TV.
  expect(tv.getByText("Kam, 10 Des · 09.30–11.30")).toBeTruthy();
  expect(tv.getByText("Kam, 10 Des · 11.30–12.30")).toBeTruthy();
  fireEvent.click(tv.getByRole("button", { name: /Ubah layar TV/ }));
  const sheet = within(screen.getByRole("dialog", { name: "Layar TV" }));
  fireEvent.change(sheet.getByLabelText("Nama di layar"), { target: { value: "Keluarga PT Maju" } });
  fireEvent.click(sheet.getByRole("button", { name: "Terima kasih" }));
  fireEvent.change(sheet.getByLabelText("Ucapan terima kasih"), { target: { value: "Sampai ketemu lagi!" } });
  expect(sheet.getByRole("img", { name: /Terima kasih untuk Keluarga PT Maju/ })).toBeTruthy();
  fireEvent.click(sheet.getByRole("button", { name: "Simpan" }));
  expect(screen.getAllByText("Layar TV disimpan.").length).toBeGreaterThan(0);
  expect(within(screen.getByRole("region", { name: "Layar TV di lobi" })).getByRole("img", { name: /Sambutan untuk Keluarga PT Maju/ })).toBeTruthy();
});

it("lets the maker upload a photo for the TV's photo design, and takes only pictures", async () => {
  app();
  openVisit("Kunjungan PT Maju Bersama");
  fireEvent.click(within(screen.getByRole("region", { name: "Layar TV di lobi" })).getByRole("button", { name: /Ubah layar TV/ }));
  const sheet = within(screen.getByRole("dialog", { name: "Layar TV" }));
  expect(sheet.queryByLabelText("Pilih foto latar")).toBeNull();
  fireEvent.click(sheet.getByRole("button", { name: "Foto kantor" }));
  const input = sheet.getByLabelText("Pilih foto latar") as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(["x"], "catatan.txt", { type: "text/plain" })] } });
  expect(sheet.getByText("Pilih berkas gambar (JPG, PNG, atau WebP).")).toBeTruthy();
  fireEvent.change(input, { target: { files: [new File(["x"], "kantor.png", { type: "image/png" })] } });
  expect(await sheet.findByRole("button", { name: "Ganti foto" })).toBeTruthy();
  expect(sheet.getByText("Foto dipakai di kedua layar.")).toBeTruthy();
  fireEvent.click(sheet.getByRole("button", { name: "Hapus" }));
  expect(sheet.getByRole("button", { name: "Unggah foto" })).toBeTruthy();
});

it("picks the room from the office floor plan with its bookings at the visit's hours, and warns about a booked one", async () => {
  app();
  openVisit("Kunjungan PT Maju Bersama");
  fireEvent.click(screen.getByText("Ruang dan perlengkapan"));
  const sheet = within(screen.getByRole("dialog", { name: "Ruang dan perlengkapan" }));
  expect(sheet.getByText("Memeriksa jadwal ruang…")).toBeTruthy();
  // the plan first, named with the visit's day and hours
  expect(await sheet.findByRole("group", { name: /^Denah kantor, Kam, 10 Des, 10\.00/ })).toBeTruthy();
  // the same rooms as a list, each with its state
  fireEvent.click(sheet.getByRole("button", { name: "Daftar" }));
  const rooms = within(sheet.getByRole("list", { name: "Ruang dari denah" }));
  expect(rooms.getByRole("button", { name: /^Nagapadma/ }).textContent).toContain("Kosong");
  const vasuki = rooms.getByRole("button", { name: /^Vasuki/ });
  expect(vasuki.textContent).toContain("Terpakai 10.00–11.00");
  // a booked room can be picked, with who booked it and for what
  fireEvent.click(vasuki);
  expect((sheet.getByLabelText("Ruang yang diminta") as HTMLInputElement).value).toBe("Vasuki");
  expect(sheet.getByText("Vasuki sudah dipakai pada jam kunjungan:")).toBeTruthy();
  expect(sheet.getByText("10.00–11.00 · Rapat tim kreatif (Sari Contoh)")).toBeTruthy();
  // a free one: no warning; and a place outside the plan can still be typed
  fireEvent.click(rooms.getByRole("button", { name: /^Nagapadma/ }));
  expect(sheet.queryByText(/sudah dipakai pada jam kunjungan/)).toBeNull();
  fireEvent.change(sheet.getByLabelText("Ruang yang diminta"), { target: { value: "Kafe seberang" } });
  fireEvent.click(sheet.getByRole("button", { name: "Simpan" }));
  expect(screen.getAllByText("Detail disimpan.").length).toBeGreaterThan(0);
  expect(screen.queryByRole("dialog", { name: "Ruang dan perlengkapan" })).toBeNull();
});

it("lets GA/HR tick the rooms of the plan and keep the meal options with a name, a line and an order", async () => {
  app();
  open("Akun Dita Contoh");
  fireEvent.click(screen.getByRole("button", { name: "HR & General Affair" }));
  fireEvent.click(screen.getByRole("button", { name: /Admin Hosting/ }));
  fireEvent.click(screen.getByRole("button", { name: "Pengaturan" }));
  expect(screen.getByRole("button", { name: /^Ruang dari denah/ }).textContent).toContain("6 ruang");

  fireEvent.click(screen.getByText("Ruang dari denah"));
  const roomsSheet = within(screen.getByRole("dialog", { name: "Ruang dari denah" }));
  fireEvent.click(await roomsSheet.findByRole("checkbox", { name: /^Communal Space/ }));
  expect(roomsSheet.getByRole("link", { name: "Admin WAM, Ruang dan denah" }).getAttribute("href")).toBe("/admin/wam/ruang");
  fireEvent.click(roomsSheet.getByRole("button", { name: "Simpan" }));
  expect(screen.getByRole("button", { name: /^Ruang dari denah/ }).textContent).toContain("5 ruang");

  fireEvent.click(screen.getByText("Makanan"));
  const meals = within(screen.getByRole("dialog", { name: "Makanan" }));
  // "no meal" stays; the others can go
  expect(meals.queryByRole("button", { name: "Hapus Tanpa makanan" })).toBeNull();
  expect(meals.getByText("Selalu ada")).toBeTruthy();
  fireEvent.click(meals.getByRole("button", { name: "Tambah pilihan" }));
  expect((meals.getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(true);
  const names = meals.getAllByLabelText("Nama");
  fireEvent.change(names.at(-1)!, { target: { value: "Snack sore" } });
  fireEvent.change(meals.getAllByLabelText("Keterangan").at(-1)!, { target: { value: "Kue dan teh setelah rapat." } });
  fireEvent.click(meals.getByRole("button", { name: "Naikkan Snack sore" }));
  fireEvent.click(meals.getByRole("button", { name: "Hapus Breakfast" }));
  fireEvent.click(meals.getByRole("button", { name: "Simpan" }));
  expect(screen.getByRole("button", { name: /^Makanan/ }).textContent).toContain("5 pilihan");

  // the visit's Tambahan offers it, in that order, with its line
  open("Kembali");
  open("Kembali");
  openVisit("Kunjungan PT Maju Bersama");
  fireEvent.click(screen.getByText("Tujuan kunjungan"));
  const extras = within(screen.getByRole("dialog", { name: "Tambahan" }));
  expect(extras.getAllByRole("radio").map(radio => radio.closest("label")?.querySelector("span span")?.textContent))
    .toEqual(["Tanpa makanan", "Coffee break", "Makan siang", "Snack sore", "Early dinner"]);
  expect(extras.queryByRole("radio", { name: /^Breakfast/ })).toBeNull();
});
