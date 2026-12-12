import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderIn } from "@/components/hr/test-lang";
import { HostingApp } from "./HostingApp";

/* Hosting's prototype (8 Dec 2026): made-up visits, kept in memory. */
// jsdom has no scrolling: each step of the request scrolls to its top.
beforeEach(() => { window.scrollTo = vi.fn(); Element.prototype.scrollIntoView = vi.fn(); });
afterEach(cleanup);
const app = () => renderIn("id", <HostingApp />);
/** A visit's card on the home: the "next" card for the first one, else the list card (the to-do row of the same visit comes before it). */
const openVisit = (title: string) => fireEvent.click(screen.getAllByRole("button", { name: new RegExp(`^(Kunjungan berikutnya: )?${title}`) }).at(-1)!);
const open = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
/** A field by its label, with or without the required mark after it (12 Dec 2026: a "*" follows a required label). */
const label = (text: string) => new RegExp(`^${text}\\*?$`);
/** The guest's WhatsApp number (12 Dec 2026): a fixed "+62" box sits inside its label, before the input. */
const phoneField = () => request().getByLabelText(/^Nomor WhatsApp\*?\+62$/) as HTMLInputElement;
/** Each guest's position and company, required in step 1 (12 Dec 2026). */
const fillPosition = (value = "Manager, PT Contoh") => fireEvent.change(request().getByLabelText(label("Jabatan dan perusahaan")), { target: { value } });
/** The hosting request, a sheet of six steps (12 Dec 2026), looked up again at each step. */
const request = () => within(screen.getByRole("dialog", { name: "Request hosting" }));
const startRequest = () => { fireEvent.click(screen.getByRole("button", { name: "Request hosting" })); return request(); };
/** Lanjut stays tappable while a step misses something (it then says what is missing): it is only marked aria-disabled. */
const blocked = () => request().getByRole("button", { name: "Lanjut" }).getAttribute("aria-disabled") === "true";
/** The page the guests get is picked in a select; "Lihat contoh" opens the picked one as a miniature on a screen of its own. */
const MINISITE_TILE: Record<string, RegExp> = { panduan: /^Panduan ke Werkudara/, lengkap: /^Undangan lengkap/, tidak: /^Tanpa minisite/ };
const microsite = () => within(request().getByRole("group", { name: label("Pilihan microsite") }));
const pickMinisite = (word: string) => fireEvent.click(microsite().getByRole("radio", { name: MINISITE_TILE[word] }));
const pickedMinisite = () => (microsite().getAllByRole("radio") as HTMLInputElement[]).find(radio => radio.checked)?.value;
/** From step 1 filled in: step 2 asks for the companions and the purpose, steps 3 and 4 are skipped, step 5 goes on without a room, step 6 submits. */
const finishRequest = () => {
  fireEvent.click(request().getByRole("button", { name: "Lanjut" }));
  fireEvent.change(request().getByLabelText(label("Pendamping tamu")), { target: { value: "Dita Contoh" } });
  fireEvent.change(request().getByLabelText(label("Tujuan kunjungan")), { target: { value: "Perkenalan" } });
  fireEvent.click(request().getByRole("button", { name: "Lanjut" }));
  for (let step = 3; step <= 4; step++) fireEvent.click(request().getByRole("button", { name: "Lewati" }));
  fireEvent.click(request().getByRole("button", { name: "Lanjut" }));
  fireEvent.click(request().getByRole("button", { name: "Submit request" }));
};

it("opens on a calendar, then the person's own visits (each with what is still to do), then others' by day, with no bottom menu", () => {
  app();
  expect(screen.getByRole("heading", { name: "Halo, Dita" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Kalender Hosting" })).toBeTruthy();
  expect(screen.queryByRole("navigation", { name: "Menu utama" })).toBeNull();
  // The calendar comes first.
  const regions = screen.getAllByRole("region").map(region => region.getAttribute("aria-label") ?? region.getAttribute("aria-labelledby"));
  expect(regions.indexOf("calendar-month")).toBeLessThan(regions.indexOf("own-visits"));
  // The person's own visits, marked as theirs, each saying what is still to do (no separate to-do list).
  const own = within(screen.getByRole("region", { name: /^Kunjunganmu/ }));
  expect(own.getAllByRole("button").map(button => button.textContent)).toEqual([
    expect.stringContaining("Kunjungan PT Maju Bersama"), expect.stringContaining("Studi banding Dinas Pariwisata"), expect.stringContaining("Kick-off acara tahunan PT Arta Contoh"),
  ]);
  expect(own.getByRole("button", { name: /^Kunjungan PT Maju Bersama/ }).textContent).toContain("Kirim undangan ke 1 tamu");
  expect(own.queryByText("Tur kantor Universitas Contoh")).toBeNull();
  expect(screen.queryByRole("region", { name: "Perlu dikerjakan" })).toBeNull();
  // Other people's next visits, grouped by day, with whose they are.
  const list = within(screen.getByRole("region", { name: "Kunjungan orang lain" }));
  expect(list.getAllByRole("heading", { level: 3 }).map(heading => heading.textContent)).toEqual(expect.arrayContaining(["Hari iniSel, 8 Des", "Kam, 10 Des", "Sab, 12 Des"]));
  const today = within(list.getByRole("region", { name: "Hari ini, Sel, 8 Des" }));
  expect(today.getByRole("button", { name: /^Rapat vendor katering/ }).textContent).toContain("Sinta Contoh");
  expect(list.queryByText("Kamu")).toBeNull();
  expect(list.getByRole("button", { name: /^Tur kantor Universitas Contoh/ }).textContent).toContain("Raka Contoh");
  expect(list.getByRole("button", { name: /^Lihat semua/ })).toBeTruthy();
  // The one action floats and is always at hand, said in words.
  expect(screen.getByRole("button", { name: "Request hosting" }).textContent).toContain("Request hosting");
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
  expect(screen.queryByRole("region", { name: "Kunjungan orang lain" })).toBeNull();
  fireEvent.click(picked.getByRole("button", { name: "Semua" }));
  expect(screen.getByRole("region", { name: "Kunjungan orang lain" })).toBeTruthy();
  fireEvent.click(calendar.getByRole("button", { name: /^Rab, 16 Des/ }));
  expect(screen.getByText("Tidak ada kunjungan di tanggal ini.")).toBeTruthy();
  fireEvent.click(calendar.getByRole("button", { name: /^Rab, 16 Des/ }));
  expect(screen.getByRole("region", { name: "Kunjungan orang lain" })).toBeTruthy();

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
  const sheet = startRequest();
  // No action in the header: the steps are moved with the buttons at the bottom.
  expect(sheet.queryByRole("button", { name: "Buat" })).toBeNull();
  expect(sheet.getByLabelText("Langkah 1 dari 6: Data utama tamu")).toBeTruthy();
  expect(sheet.queryByRole("button", { name: "Kembali" })).toBeNull();
  const next = () => request().getByRole("button", { name: "Lanjut" });
  expect(blocked()).toBe(true);
  expect(sheet.getByText(/Masih perlu: nama kunjungan, tanggal, satu tamu/)).toBeTruthy();
  // The office and the maker are filled in already: the short form does not ask for them.
  expect(sheet.queryByLabelText("Tempat")).toBeNull();
  expect(sheet.queryByLabelText("Penanggung jawab")).toBeNull();
  fireEvent.change(screen.getByLabelText(label("Nama kunjungan")), { target: { value: "Kunjungan CV Contoh" } });
  fireEvent.change(screen.getByLabelText(label("Tanggal")), { target: { value: "2026-12-18" } });
  fireEvent.change(screen.getByLabelText(label("Nama tamu")), { target: { value: "Ibu Tari" } });
  // One guest with how many come (a counter, 1 by default); she comes with two others.
  const party = request().getByLabelText(label("Jumlah tamu")) as HTMLInputElement;
  expect(party.value).toBe("1");
  open("Tambah jumlah tamu");
  open("Tambah jumlah tamu");
  expect(party.value).toBe("3");
  fireEvent.change(phoneField(), { target: { value: "123" } });
  expect(screen.getByText("Nomor HP dimulai dengan 8, mis. 81234567890.")).toBeTruthy();
  expect(blocked()).toBe(true);
  // A tap on Lanjut while something is missing stays on the step and says it.
  fireEvent.click(next());
  expect(request().getByRole("alert").textContent).toContain("Masih perlu: nama dan nomor WhatsApp tamu, jabatan dan perusahaan");
  expect(request().getByLabelText("Langkah 1 dari 6: Data utama tamu")).toBeTruthy();
  // Typed with the 0 in front and spaces, it shows after +62 as digits only.
  fireEvent.change(phoneField(), { target: { value: "0812 3456 7890" } });
  expect(phoneField().value).toBe("81234567890");
  // The position and company is required too: the step waits for it.
  expect(blocked()).toBe(true);
  expect(request().getByText("Masih perlu: jabatan dan perusahaan.")).toBeTruthy();
  fillPosition("Direktur, CV Contoh");
  expect(blocked()).toBe(false);
  expect(request().queryByText(/Masih perlu/)).toBeNull();
  fireEvent.click(next());

  // Step 2: the companions and the purpose are required; the food is a choice with a note.
  expect(request().getByLabelText("Langkah 2 dari 6: Pendamping dan tujuan")).toBeTruthy();
  expect(blocked()).toBe(true);
  expect(request().getByText(/Masih perlu: pendamping, tujuan kunjungan/)).toBeTruthy();
  expect(request().getByRole("group", { name: "Kebutuhan konsumsi" })).toBeTruthy();
  expect(request().getByLabelText("Catatan konsumsi")).toBeTruthy();
  fireEvent.change(request().getByLabelText(label("Pendamping tamu")), { target: { value: "2 orang panitia" } });
  expect(blocked()).toBe(true);
  fireEvent.change(request().getByLabelText(label("Tujuan kunjungan")), { target: { value: "Perkenalan" } });
  expect(blocked()).toBe(false);
  fireEvent.click(next());

  // Steps 3 and 4 are optional and can be skipped; Kembali goes a step back.
  expect(request().getByLabelText("Langkah 3 dari 6: Detail kunjungan")).toBeTruthy();
  expect(request().getByText("Opsional")).toBeTruthy();
  expect(request().getByRole("group", { name: "Latar belakang" })).toBeTruthy();
  expect(request().getByLabelText(/^Ringkasan kegiatan/)).toBeTruthy();
  // The company and the first visit are no longer asked here (Tambahan on the visit's page keeps them).
  expect(request().queryByRole("group", { name: "Pertama kali ke kantor Werkudara?" })).toBeNull();
  fireEvent.click(request().getByRole("button", { name: "Kembali" }));
  expect((request().getByLabelText(label("Pendamping tamu")) as HTMLInputElement).value).toBe("2 orang panitia");
  fireEvent.click(next());
  fireEvent.click(request().getByRole("button", { name: "Lewati" }));
  expect(request().getByLabelText("Langkah 4 dari 6: Preferensi tamu")).toBeTruthy();
  fireEvent.click(request().getByRole("button", { name: "Lewati" }));
  expect(request().getByLabelText("Langkah 5 dari 6: Saran ruangan")).toBeTruthy();
  // The room is not optional as a step: only Lanjut (the room itself may stay empty).
  expect(request().queryByRole("button", { name: "Lewati" })).toBeNull();
  fireEvent.click(next());

  // Step 6: the summary, each part with Ubah, then Submit request.
  expect(request().getByLabelText("Langkah 6 dari 6: Ringkasan kunjungan")).toBeTruthy();
  expect(request().queryByRole("button", { name: "Lewati" })).toBeNull();
  expect(request().getByText(/^Kunjungan CV Contoh · Ibu Tari · 3 tamu · Jum, 18 Des, 10/)).toBeTruthy();
  expect(request().getByText("Pendamping: 2 orang panitia · Tujuan: Perkenalan")).toBeTruthy();
  expect(request().getAllByRole("button", { name: /^Ubah / }).length).toBeGreaterThan(0);
  // Ubah goes back to that step, with what was typed still there.
  fireEvent.click(request().getByRole("button", { name: "Ubah pendamping dan tujuan" }));
  expect((request().getByLabelText(label("Pendamping tamu")) as HTMLInputElement).value).toBe("2 orang panitia");
  fireEvent.click(next());
  for (let step = 3; step <= 4; step++) fireEvent.click(request().getByRole("button", { name: "Lewati" }));
  fireEvent.click(next());
  fireEvent.click(request().getByRole("button", { name: "Submit request" }));

  // The send step: the message is ready as a WhatsApp link, and a tap counts the guest as sent.
  expect(screen.getByRole("heading", { name: "Request terkirim" })).toBeTruthy();
  const send = screen.getByRole("link", { name: "Kirim ke Ibu Tari lewat WhatsApp" }) as HTMLAnchorElement;
  expect(send.href).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=/);
  expect(decodeURIComponent(send.href)).toContain("Kunjungan CV Contoh");
  const step = within(screen.getByRole("dialog", { name: "Request terkirim" }));
  expect(step.getByText("Belum dikirim")).toBeTruthy();
  fireEvent.click(send);
  expect(step.getByText("Terkirim")).toBeTruthy();

  fireEvent.click(step.getByRole("button", { name: "Lihat kunjungan" }));
  expect(screen.getByRole("heading", { name: "Kunjungan CV Contoh" })).toBeTruthy();
  expect(screen.getByText("Terkirim ke 1 tamu")).toBeTruthy();
  // The office the form filled in on its own.
  expect(screen.getAllByText("Kantor Werkudara").length).toBeGreaterThan(0);
  // On the home list the visit counts the people who come, not the one row.
  open("Kembali");
  const own = within(screen.getByRole("region", { name: /^Kunjunganmu/ }));
  expect(own.getByRole("button", { name: /^Kunjungan CV Contoh/ }).textContent).toContain("3 tamu");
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
  fireEvent.change(within(sheet).getByLabelText(label("Tujuan kunjungan")), { target: { value: "Studi banding layanan tamu" } });
  // several meals can be ticked (12 Dec 2026); none ticked is "no meal"
  expect(within(sheet).queryByRole("checkbox", { name: /^Tanpa makanan/ })).toBeNull();
  fireEvent.click(within(sheet).getByRole("checkbox", { name: /^Breakfast/ }));
  fireEvent.click(within(sheet).getByRole("checkbox", { name: /^Makan siang/ }));
  fireEvent.change(within(sheet).getByLabelText(label("Pendamping tamu")), { target: { value: "2 orang panitia" } });
  expect(within(sheet).getByLabelText("Catatan konsumsi")).toBeTruthy();
  fireEvent.click(within(within(sheet).getByRole("group", { name: "Pertama kali ke kantor Werkudara?" })).getByRole("radio", { name: "Ya" }));
  fireEvent.click(within(sheet).getByRole("button", { name: "Simpan" }));
  expect(screen.getByText("Studi banding layanan tamu")).toBeTruthy();
  expect(screen.getByText("2 orang panitia")).toBeTruthy();
  expect(screen.getByText("Ya")).toBeTruthy();
  expect(screen.getByText("Breakfast, Makan siang")).toBeTruthy();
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

it("asks for the guests in step 1 per guest or per company: a person's name, how many come, the position and the number after +62", () => {
  app();
  const sheet = startRequest();
  // The switch is back (12 Dec 2026), Per tamu first.
  const how = within(sheet.getByRole("group", { name: "Cara mengisi tamu" }));
  expect(how.getByRole("button", { name: "Per tamu" }).getAttribute("aria-pressed")).toBe("true");
  expect(how.getByRole("button", { name: "Per perusahaan" }).getAttribute("aria-pressed")).toBe("false");
  expect(sheet.queryByLabelText(label("Nama perusahaan"))).toBeNull();
  expect(sheet.queryByLabelText(label("Jumlah orang"))).toBeNull();
  expect((sheet.getByLabelText(label("Nama tamu")) as HTMLInputElement).placeholder).toBe("Bapak Andi Wijaya");
  // How many come: − and + around a box that takes digits only, from 1 to 999.
  const party = sheet.getByLabelText(label("Jumlah tamu")) as HTMLInputElement;
  expect(party.tagName).toBe("INPUT");
  expect(party.inputMode).toBe("numeric");
  expect(party.value).toBe("1");
  const less = sheet.getByRole("button", { name: "Kurangi jumlah tamu" }) as HTMLButtonElement;
  const more = sheet.getByRole("button", { name: "Tambah jumlah tamu" }) as HTMLButtonElement;
  expect(less.disabled).toBe(true);
  fireEvent.click(more);
  expect(party.value).toBe("2");
  expect(less.disabled).toBe(false);
  fireEvent.click(less);
  expect(party.value).toBe("1");
  fireEvent.change(party, { target: { value: "12a" } });
  expect(party.value).toBe("12");
  fireEvent.change(party, { target: { value: "999" } });
  expect(more.disabled).toBe(true);
  fireEvent.click(more);
  expect(party.value).toBe("999");
  // Left empty, it goes back to 1.
  fireEvent.change(party, { target: { value: "" } });
  fireEvent.blur(party);
  expect(party.value).toBe("1");
  const position = sheet.getByLabelText(label("Jabatan dan perusahaan")) as HTMLInputElement;
  expect(position.placeholder).toBe("Direktur, PT Maju Bersama");
  expect(position.required).toBe(true);
  expect(sheet.getByLabelText("Kode negara Indonesia").textContent).toBe("+62");
  expect(phoneField().placeholder).toBe("81234567890");
  // Digits only: spaces and letters do not stay.
  fireEvent.change(phoneField(), { target: { value: "812 1111 2222x" } });
  expect(phoneField().value).toBe("81211112222");
  // A guest with a name but no position cannot go on.
  fireEvent.change(sheet.getByLabelText(label("Nama tamu")), { target: { value: "Ibu Wulan" } });
  expect(request().getByText(/jabatan dan perusahaan/)).toBeTruthy();
  // More guests can be added, each with Hapus.
  expect(sheet.queryByRole("button", { name: "Hapus" })).toBeNull();
  fireEvent.click(sheet.getByRole("button", { name: "Tambah tamu" }));
  expect(sheet.getAllByLabelText(label("Nama tamu"))).toHaveLength(2);
  expect(sheet.getAllByRole("button", { name: "Hapus" })).toHaveLength(2);
  fireEvent.click(sheet.getAllByRole("button", { name: "Hapus" })[1]);
  expect(sheet.getAllByLabelText(label("Nama tamu"))).toHaveLength(1);
  // Per perusahaan: the company, how many people, the contact's name and WhatsApp; no position.
  fireEvent.click(how.getByRole("button", { name: "Per perusahaan" }));
  expect(how.getByRole("button", { name: "Per perusahaan" }).getAttribute("aria-pressed")).toBe("true");
  expect(sheet.getByLabelText(label("Nama perusahaan"))).toBeTruthy();
  expect(sheet.getByLabelText(label("Jumlah orang"))).toBeTruthy();
  expect(sheet.getByRole("button", { name: "Kurangi jumlah orang" })).toBeTruthy();
  expect(sheet.getByRole("button", { name: "Tambah jumlah orang" })).toBeTruthy();
  expect(sheet.getByLabelText("Nama kontak")).toBeTruthy();
  expect(sheet.getByLabelText(/^Nomor WhatsApp kontak\*?\+62$/)).toBeTruthy();
  expect(sheet.queryByLabelText(label("Jabatan dan perusahaan"))).toBeNull();
  expect(sheet.queryByLabelText(label("Jumlah tamu"))).toBeNull();
  expect(sheet.getByRole("button", { name: "Tambah perusahaan" })).toBeTruthy();
});

it("makes a company visit from the request: the company, how many people, the contact, and a message with the head count", () => {
  app();
  startRequest();
  fireEvent.change(screen.getByLabelText(label("Nama kunjungan")), { target: { value: "Studi banding PT Contoh" } });
  fireEvent.change(screen.getByLabelText(label("Tanggal")), { target: { value: "2026-12-20" } });
  fireEvent.click(within(request().getByRole("group", { name: "Cara mengisi tamu" })).getByRole("button", { name: "Per perusahaan" }));
  expect(request().getByText(/Masih perlu: satu perusahaan/)).toBeTruthy();
  fireEvent.change(request().getByLabelText(label("Nama perusahaan")), { target: { value: "PT Contoh Abadi" } });
  fireEvent.change(request().getByLabelText(/^Nomor WhatsApp kontak\*?\+62$/), { target: { value: "0812 0000 0123" } });
  fireEvent.change(request().getByLabelText(label("Jumlah orang")), { target: { value: "8" } });
  fireEvent.change(request().getByLabelText("Nama kontak"), { target: { value: "Ibu Wulan" } });
  // No position is asked for a company.
  expect(blocked()).toBe(false);
  fireEvent.click(request().getByRole("button", { name: "Lanjut" }));
  fireEvent.change(request().getByLabelText(label("Pendamping tamu")), { target: { value: "Dita Contoh" } });
  fireEvent.change(request().getByLabelText(label("Tujuan kunjungan")), { target: { value: "Studi banding" } });
  fireEvent.click(request().getByRole("button", { name: "Lanjut" }));
  for (let step = 3; step <= 4; step++) fireEvent.click(request().getByRole("button", { name: "Lewati" }));
  fireEvent.click(request().getByRole("button", { name: "Lanjut" }));
  expect(request().getByText(/^Studi banding PT Contoh · PT Contoh Abadi · 8 tamu · /)).toBeTruthy();
  fireEvent.click(request().getByRole("button", { name: "Submit request" }));
  const send = screen.getByRole("link", { name: "Kirim ke PT Contoh Abadi lewat WhatsApp" }) as HTMLAnchorElement;
  expect(send.href).toMatch(/^https:\/\/wa\.me\/6281200000123\?text=/);
  const text = decodeURIComponent(send.href);
  expect(text).toContain("Halo Ibu Wulan");
  expect(text).toContain("PT Contoh Abadi (8 orang)");
});

it("still shows and messages a company visit made before, by the company with its contact and head count", () => {
  app();
  openVisit("Studi banding Dinas Pariwisata");
  const card = within(screen.getByRole("region", { name: "Undangan" }));
  fireEvent.click(card.getByRole("button", { name: /^Perusahaan: Dinas Pariwisata Contoh/ }));
  const dialog = within(screen.getByRole("dialog", { name: "Perusahaan (1)" }));
  const send = dialog.getByRole("link", { name: "Kirim ke Dinas Pariwisata Contoh lewat WhatsApp" }) as HTMLAnchorElement;
  expect(send.href).toMatch(/^https:\/\/wa\.me\/6281200000004\?text=/);
  const text = decodeURIComponent(send.href);
  expect(text).toContain("Halo Ibu Rina Contoh");
  expect(text).toContain("Dinas Pariwisata Contoh (6 orang)");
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
  const sheet = startRequest();
  expect(pickedMinisite()).toBe("panduan");
  /** Opens the picked page's miniature, checks it, and comes back to the form. */
  const miniature = (title: string, name: RegExp) => {
    fireEvent.click(request().getByRole("button", { name: "Lihat contoh" }));
    const detail = within(screen.getByRole("dialog", { name: title }));
    expect(detail.getByRole("img", { name })).toBeTruthy();
    fireEvent.click(detail.getByRole("button", { name: "Kembali" }));
  };
  miniature("Panduan ke Werkudara", /Panduan ke Werkudara yang sudah ada, sama untuk semua tamu/);
  pickMinisite("lengkap");
  miniature("Undangan lengkap", /Undangan lengkap dari data kunjungan/);
  pickMinisite("tidak");
  miniature("Tanpa minisite", /Tanpa halaman: tamu hanya menerima teks WhatsApp/);
  fireEvent.change(sheet.getByLabelText(label("Nama kunjungan")), { target: { value: "Kunjungan CV Contoh" } });
  fireEvent.change(sheet.getByLabelText(label("Tanggal")), { target: { value: "2026-12-18" } });
  fireEvent.change(sheet.getByLabelText(label("Nama tamu")), { target: { value: "Ibu Tari" } });
  fireEvent.change(phoneField(), { target: { value: "0812 0000 0077" } });
  fillPosition();
  finishRequest();
  const send = screen.getByRole("link", { name: /Kirim ke Ibu Tari/ }) as HTMLAnchorElement;
  expect(decodeURIComponent(send.href)).not.toContain("journey.example");
  fireEvent.click(screen.getByRole("button", { name: "Lihat kunjungan" }));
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
  const sheet = startRequest();
  // After the guests, so the rest of the first step is already filled in when it is looked at.
  const pick = sheet.getByRole("group", { name: label("Pilihan microsite") });
  expect(sheet.getByLabelText(label("Nama tamu")).compareDocumentPosition(pick) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.change(sheet.getByLabelText(label("Nama kunjungan")), { target: { value: "Kunjungan CV Contoh" } });
  fireEvent.change(sheet.getByLabelText(label("Tanggal")), { target: { value: "2026-12-18" } });
  fireEvent.change(sheet.getByLabelText(label("Nama tamu")), { target: { value: "Ibu Tari" } });
  // The guide is the page as it is: no visit data in it. The full page is built from what is typed.
  fireEvent.click(sheet.getByRole("button", { name: "Lihat contoh" }));
  const guide = within(screen.getByRole("dialog", { name: "Panduan ke Werkudara" }));
  expect(guide.getByRole("img", { name: /Your Visit to Werkudara/ }).getAttribute("aria-label")).not.toContain("Kunjungan CV Contoh");
  fireEvent.click(guide.getByRole("button", { name: "Kembali" }));
  // "Lihat contoh" opens the choice that is picked.
  pickMinisite("lengkap");
  fireEvent.click(request().getByRole("button", { name: "Lihat contoh" }));
  const detail = within(screen.getByRole("dialog", { name: "Undangan lengkap" }));
  expect(detail.getByRole("img", { name: /Kunjungan CV Contoh, Jum, 18 Des/ })).toBeTruthy();
  expect(detail.getByLabelText("Contoh pesan untuk tamu").textContent).toContain("Halo Ibu Tari");
  expect(detail.getByLabelText("Contoh pesan untuk tamu").textContent).toContain("https://journey.example/u/");
  fireEvent.click(detail.getByRole("button", { name: "Kembali" }));
  // Back in the form with what was typed still there, and the choice kept.
  const back = request();
  expect((back.getByLabelText(label("Nama kunjungan")) as HTMLInputElement).value).toBe("Kunjungan CV Contoh");
  expect(back.getByRole("radio", { name: MINISITE_TILE.lengkap }) as HTMLInputElement).toHaveProperty("checked", true);
  // The detail of "Tanpa" says there is no link.
  pickMinisite("tidak");
  fireEvent.click(request().getByRole("button", { name: "Lihat contoh" }));
  const none = within(screen.getByRole("dialog", { name: "Tanpa minisite" }));
  expect(none.getByLabelText("Contoh pesan untuk tamu").textContent).not.toContain("journey.example");
  fireEvent.click(none.getByRole("button", { name: "Kembali" }));
  expect(screen.getByRole("dialog", { name: "Request hosting" })).toBeTruthy();
});

it("recognises a returning guest while the name is typed, and does not ask for what is known", () => {
  app();
  const sheet = startRequest();
  fireEvent.change(sheet.getByLabelText(label("Nama tamu")), { target: { value: "may" } });
  const offer = within(sheet.getByRole("list", { name: "Tamu yang pernah berkunjung" }));
  expect(offer.getByText("Ibu Maya Contoh")).toBeTruthy();
  expect(offer.getByText(/Bank Contoh · 1 kali berkunjung, terakhir Rab, 2 Des/)).toBeTruthy();
  fireEvent.click(offer.getByRole("button", { name: /Ibu Maya Contoh/ }));
  expect((sheet.getByLabelText(label("Nama tamu")) as HTMLInputElement).value).toBe("Ibu Maya Contoh");
  // The known number shows after the fixed +62, digits only, without its 0.
  expect(phoneField().value).toBe("81200000010");
  expect(sheet.queryByRole("list", { name: "Tamu yang pernah berkunjung" })).toBeNull();
  expect(sheet.getByText(/^Dari kunjungan sebelumnya sudah terisi:/).textContent).toContain("perusahaan, hubungan, kunjungan pertama, selera, kenyamanan, riwayat");
  // Her earlier visit kept no position, so it is still asked (and required) here.
  expect((sheet.getByLabelText(label("Jabatan dan perusahaan")) as HTMLInputElement).value).toBe("");
  fillPosition("Manager, Bank Contoh");
  fireEvent.change(sheet.getByLabelText(label("Nama kunjungan")), { target: { value: "Kunjungan Bank Contoh lagi" } });
  fireEvent.change(sheet.getByLabelText(label("Tanggal")), { target: { value: "2026-12-22" } });
  // What is known shows in the later steps, already filled in.
  fireEvent.click(request().getByRole("button", { name: "Lanjut" }));
  fireEvent.change(request().getByLabelText(label("Pendamping tamu")), { target: { value: "Dita Contoh" } });
  fireEvent.change(request().getByLabelText(label("Tujuan kunjungan")), { target: { value: "Tindak lanjut" } });
  fireEvent.click(request().getByRole("button", { name: "Lanjut" }));
  // The earlier relation is picked already; the company and the first visit are carried without being asked.
  expect((within(request().getByRole("group", { name: "Latar belakang" })).getByRole("radio", { name: "Klien" }) as HTMLInputElement).checked).toBe(true);
  expect(request().queryByLabelText("Perusahaan tamu")).toBeNull();
  expect(request().queryByRole("group", { name: "Pertama kali ke kantor Werkudara?" })).toBeNull();
  for (let step = 3; step <= 4; step++) fireEvent.click(request().getByRole("button", { name: "Lewati" }));
  fireEvent.click(request().getByRole("button", { name: "Lanjut" }));
  // The summary shows what was carried.
  expect(request().getByText("Latar: Klien · Teh tanpa gula · Butuh kursi tanpa tangga")).toBeTruthy();
  fireEvent.click(request().getByRole("button", { name: "Submit request" }));
  fireEvent.click(screen.getByRole("button", { name: "Lihat kunjungan" }));
  expect(screen.getAllByText("Bank Contoh").length).toBeGreaterThan(0); // the company, already there (and under the name on the TV preview)
  expect(screen.getByText("Pernah datang")).toBeTruthy(); // not the first visit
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
  fireEvent.click(sheet.getByRole("button", { name: "Foto" }));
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
  expect(within(extras.getByRole("group", { name: "Konsumsi" })).getAllByRole("checkbox").map(box => box.closest("label")?.querySelector("strong")?.textContent))
    .toEqual(["Coffee break", "Makan siang", "Snack sore", "Early dinner"]);
  expect(extras.queryByRole("checkbox", { name: /^Breakfast/ })).toBeNull();
});
