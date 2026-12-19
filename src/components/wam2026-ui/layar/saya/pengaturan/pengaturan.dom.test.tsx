import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let jalur = "/dev-preview/wam2026-ui/app/saya/pengaturan";
vi.mock("next/navigation", () => ({
  usePathname: () => jalur,
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import { AppShell, LayarApp } from "../../../shell";
import { LAYAR_PENGATURAN } from "./registri";
import { cekAturan } from "./SheetPassword";

const DASAR = "/dev-preview/wam2026-ui/app/";

async function buka(path: string, peran = "peserta") {
  jalur = DASAR + path;
  sessionStorage.setItem("wam2026-ui-demo", JSON.stringify({ peran, keadaan: "hari-2" }));
  const galat = vi.spyOn(console, "error");
  await act(async () => {
    render(<AppShell><LayarApp /></AppShell>);
  });
  expect(screen.queryByText("Layar ini belum dibuat")).toBeNull();
  expect(galat).not.toHaveBeenCalled();
  galat.mockRestore();
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.useRealTimers();
});

describe("registri pengaturan", () => {
  it("tiap entri punya frame angka dan pola unik", () => {
    const pola = LAYAR_PENGATURAN.map((e) => e.pola);
    expect(new Set(pola).size).toBe(pola.length);
    for (const e of LAYAR_PENGATURAN) expect(e.frame).toMatch(/^\d+$/);
  });

  it("semua entri tampil tanpa galat", async () => {
    for (const e of LAYAR_PENGATURAN) {
      await buka(e.pola);
      cleanup();
    }
  });
});

describe("Pengaturan utama [37133]", () => {
  it("menampilkan grup, catatan, versi, dan lencana Aktif", async () => {
    await buka("saya/pengaturan");
    expect(screen.getByRole("heading", { name: "Pengaturan", level: 1 })).toBeTruthy();
    for (const g of ["TAMPILAN", "NOTIFIKASI", "MISI", "MOMEN", "WAM WRAPPED", "AKUN", "BANTUAN"]) {
      expect(screen.getByText(g)).toBeTruthy();
    }
    expect(screen.getByText("Indonesia")).toBeTruthy();
    expect(screen.getByText("Aktif")).toBeTruthy();
    expect(screen.getByText("WAM 2026 · versi 1.0")).toBeTruthy();
    expect(screen.getByText("Pukul 21.00 sampai 06.00 hanya pengumuman panitia dan perubahan jadwal yang dikirim ke HP.")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Hubungi panitia/ }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/saya/bantuan");
  });

  it("sakelar berubah saat diketuk", async () => {
    await buka("saya/pengaturan");
    const gerak = screen.getByRole("switch", { name: "Kurangi gerak" });
    expect(gerak.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(gerak);
    expect(gerak.getAttribute("aria-checked")).toBe("true");
  });

  it("memuat dan offline", async () => {
    await buka("saya/pengaturan/memuat");
    expect(screen.getByRole("status", { name: "Memuat pengaturan" })).toBeTruthy();
    cleanup();
    await buka("saya/pengaturan/offline");
    expect(screen.getByText("Offline. Perubahan disimpan setelah tersambung lagi.")).toBeTruthy();
  });

  it("toast password tersimpan [37525]", async () => {
    await buka("saya/pengaturan/password-tersimpan");
    expect(screen.getByText("Password baru tersimpan. HP lain perlu masuk lagi.")).toBeTruthy();
  });
});

describe("sheet Notifikasi di HP", () => {
  it("dari daftar: Kirim tes memberi pesan terkirim, sakelar mati kembali ke belum aktif", async () => {
    await buka("saya/pengaturan");
    fireEvent.click(screen.getByRole("button", { name: /Notifikasi di HP/ }));
    const sheet = screen.getByRole("dialog", { name: "Notifikasi di HP" });
    expect(within(sheet).getByText("HP ini · iPhone · iOS 17.2 · Safari")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Kirim tes" }));
    expect(within(sheet).getByText("Terkirim. Notifikasinya muncul dalam beberapa detik.")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("switch", { name: "Notifikasi di HP" }));
    expect(within(sheet).getByRole("button", { name: "Aktifkan notifikasi" })).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Tutup" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByText("Aktif")).toBeNull();
  });

  it("tes dengan aplikasi ditutup: hitung mundur 8 lalu Sudah muncul?", async () => {
    vi.useFakeTimers();
    jalur = DASAR + "saya/pengaturan/notifikasi-aktif";
    sessionStorage.setItem("wam2026-ui-demo", JSON.stringify({ peran: "peserta", keadaan: "hari-2" }));
    render(<AppShell><LayarApp /></AppShell>);
    fireEvent.click(screen.getByRole("button", { name: "Tes dengan aplikasi ditutup" }));
    expect(screen.getByText("Tutup aplikasi sekarang dan kunci layar. Notifikasi dikirim dalam 8 detik.")).toBeTruthy();
    expect(screen.getByText("8")).toBeTruthy();
    act(() => { vi.advanceTimersByTime(8000); });
    expect(screen.getByText("Sudah muncul?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tidak muncul" }));
    expect(screen.getByText("Notifikasi diblokir di HP ini")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Coba aktifkan lagi" }));
    expect(screen.getByRole("button", { name: "Kirim tes" })).toBeTruthy();
  });

  it("keadaan khusus iPhone dan iOS lama", async () => {
    await buka("saya/pengaturan/notifikasi-iphone-belum-dipasang");
    expect(screen.getByText("Pasang dulu")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cara pasang aplikasi dan aktifkan notifikasi" }));
    expect(screen.getByRole("dialog", { name: "Pasang WAM ke layar utama" })).toBeTruthy();
    cleanup();
    await buka("saya/pengaturan/notifikasi-ios-lama");
    expect(screen.getByText("HP ini · iPhone · iOS 15.8 · Safari")).toBeTruthy();
    expect(screen.getByText("Perlu diperbarui")).toBeTruthy();
    cleanup();
    await buka("saya/pengaturan/notifikasi-tes-gagal");
    expect(screen.getByText("Tes belum terkirim. Periksa sambungan, lalu coba lagi.")).toBeTruthy();
  });
});

describe("sheet Ganti password", () => {
  it("aturan password", () => {
    expect(cekAturan("lama1234", "pendek")).toEqual([false, false, true]);
    expect(cekAturan("lama1234", "lama1234")).toEqual([true, true, false]);
    expect(cekAturan("lama1234", "baru2026x")).toEqual([true, true, true]);
  });

  it("Simpan aktif hanya bila valid, lalu toast", async () => {
    await buka("saya/pengaturan/ganti-password");
    const simpan = screen.getByRole("button", { name: "Simpan" }) as HTMLButtonElement;
    expect(simpan.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Password saat ini"), { target: { value: "lama1234" } });
    fireEvent.change(screen.getByLabelText("Password baru"), { target: { value: "baru2026x" } });
    const ulangi = screen.getByLabelText("Ulangi password baru");
    fireEvent.change(ulangi, { target: { value: "baru2026" } });
    fireEvent.blur(ulangi);
    expect(screen.getByText("Belum sama dengan password baru.")).toBeTruthy();
    expect(simpan.disabled).toBe(true);
    fireEvent.change(ulangi, { target: { value: "baru2026x" } });
    expect(screen.queryByText("Belum sama dengan password baru.")).toBeNull();
    expect(simpan.disabled).toBe(false);
    fireEvent.click(simpan);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Password baru tersimpan. HP lain perlu masuk lagi.")).toBeTruthy();
  });

  it("keadaan galat [39751] menampilkan pesan", async () => {
    await buka("saya/pengaturan/ganti-password-galat");
    expect(screen.getByText("Belum sama dengan password baru.")).toBeTruthy();
  });
});

describe("sheet Pasang", () => {
  it("ganti perangkat dan peramban mengganti langkah", async () => {
    await buka("saya/pengaturan/pasang-iphone");
    expect(screen.getByText("Cara memasang di Safari")).toBeTruthy();
    expect(screen.getByText("Nyalakan Buka sebagai App Web, ketuk Tambah")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Chrome" }));
    expect(screen.getByText("Buka WAM di Chrome, ketuk Bagikan")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Laptop" }));
    expect(screen.getByText("Klik ikon Instal di kolom alamat")).toBeTruthy();
    cleanup();
    await buka("saya/pengaturan/pasang-android");
    expect(screen.getByText("Ketuk Instal dan buat pintasan")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Samsung Internet" }));
    expect(screen.getByText("Pilih layar utama (Home screen)")).toBeTruthy();
  });
});
