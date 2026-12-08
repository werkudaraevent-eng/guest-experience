import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderIn } from "@/components/hr/test-lang";
import { HostingApp } from "./HostingApp";

/* Hosting's prototype (8 Dec 2026): made-up visits, kept in memory. */
beforeEach(() => { window.scrollTo = vi.fn(); });
afterEach(cleanup);
const app = () => renderIn("id", <HostingApp />);

it("lists my visits, upcoming first, and moves to the finished ones", () => {
  app();
  expect(screen.getByRole("heading", { name: "Kunjungan" })).toBeTruthy();
  expect(screen.getByText("Kunjungan PT Maju Bersama")).toBeTruthy();
  const row = within(screen.getByText("Kunjungan PT Maju Bersama").closest("li") as HTMLElement); // the guests by state, as words with counts
  expect(row.getByText("Belum dikirim")).toBeTruthy();
  expect(row.getByText("Terkirim")).toBeTruthy();
  expect(row.getByText("Dibuka")).toBeTruthy();
  expect(screen.queryByText("Tur kantor Universitas Contoh")).toBeNull(); // someone else's: only under Semua
  fireEvent.click(screen.getByRole("button", { name: /^Selesai/ }));
  expect(screen.getByText("Kunjungan Bank Contoh")).toBeTruthy();
  expect(within(screen.getByText("Kunjungan Bank Contoh").closest("li") as HTMLElement).getByText("Hadir")).toBeTruthy();
});

it("makes a visit from the event and one guest only, with the office and the maker filled in", () => {
  app();
  fireEvent.click(screen.getByRole("button", { name: "Kunjungan baru" }));
  const make = screen.getByRole("button", { name: "Buat" }) as HTMLButtonElement;
  expect(make.disabled).toBe(true);
  expect(screen.getByText(/Masih perlu: nama acara, tanggal, satu tamu/)).toBeTruthy();
  expect(screen.getByText("Kantor Werkudara")).toBeTruthy();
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
  fireEvent.click(screen.getByText("Kunjungan PT Maju Bersama"));
  expect(screen.getByText("2 dari 3 terkirim")).toBeTruthy();
  const next = screen.getByRole("link", { name: "Kirim ke Bapak Budi Contoh" });
  fireEvent.click(next);
  expect(screen.getByText("Terkirim ke 3 tamu")).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Kirim ke Bapak Budi Contoh" })).toBeNull();
});

it("shows someone else's visit without ways to change it", () => {
  app();
  fireEvent.click(screen.getByRole("button", { name: "Semua" }));
  fireEvent.click(screen.getByText("Tur kantor Universitas Contoh"));
  expect(screen.getByText(/Dibuat oleh Raka Contoh/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Ubah" })).toBeNull();
  expect(screen.queryByRole("link", { name: /lewat WhatsApp/ })).toBeNull();
  expect(screen.queryByText("Batalkan kunjungan")).toBeNull();
});

it("keeps the optional parts optional: extras can be filled in later and show on the page", () => {
  app();
  fireEvent.click(screen.getByText("Studi banding Dinas Pariwisata"));
  expect(screen.getByText("Belum diisi")).toBeTruthy();
  fireEvent.click(screen.getByText("Tujuan kunjungan"));
  const sheet = screen.getByRole("dialog", { name: "Tambahan" });
  fireEvent.change(within(sheet).getByLabelText("Tujuan kunjungan"), { target: { value: "Studi banding layanan tamu" } });
  fireEvent.click(within(sheet).getByRole("button", { name: "Makan siang" }));
  fireEvent.click(within(sheet).getByRole("button", { name: "Simpan" }));
  expect(screen.getByText("Studi banding layanan tamu")).toBeTruthy();
  expect(screen.getByText("Makan siang")).toBeTruthy();
});

it("shows the result of the invitations on the visit page: a count per state, and a count filters the guests", () => {
  app();
  fireEvent.click(screen.getByText("Kunjungan PT Maju Bersama"));
  const result = within(screen.getByRole("region", { name: "Hasil undangan" }));
  expect(result.getByText("Sudah membuka halaman tamu")).toBeTruthy();
  fireEvent.click(result.getByRole("button", { name: /Dibuka/ }));
  expect(screen.getByText("Menampilkan tamu: Dibuka")).toBeTruthy();
  expect(screen.getByText("Bapak Andi Contoh")).toBeTruthy();
  expect(screen.queryByText("Ibu Sari Contoh")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Tampilkan semua" }));
  expect(screen.getByText("Ibu Sari Contoh")).toBeTruthy();
});
