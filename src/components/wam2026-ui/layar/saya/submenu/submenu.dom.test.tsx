import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/saya",
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import { PenyediaDemo } from "../../../shell/Demo";
import { PenyediaToast } from "../../../ui/Toast";
import { LAYAR_SUBMENU } from "./registri";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

async function buka(pola: string) {
  const entri = LAYAR_SUBMENU.find((x) => x.pola === pola);
  if (!entri) throw new Error(`pola tidak ada: ${pola}`);
  const K = entri.komponen;
  await act(async () => {
    render(<PenyediaDemo><PenyediaToast><K param={{}} /></PenyediaToast></PenyediaDemo>);
  });
}

const TEKS_KUNCI: Record<string, string[]> = {
  "saya/kamar": ["Kamar 214", "Lantai 2 · 2 orang", "Rani Wijaya (kamu)", "Sel, 5 Jan · 17.30", "Jum, 8 Jan · 10.00", "Bantuan kamar"],
  "saya/kamar/belum-diterbitkan": ["Kamar belum diterbitkan", "Kamu akan diberi kabar."],
  "saya/kamar/memuat": ["Kamar"],
  "saya/kamar/offline": ["Offline. Data terakhir 08.20.", "Kamar 214"],
  "saya/kamar/profil-teman": ["Profil teman sekamar", "Ada Lovelace", "Penjelajah · Rare", "Kuliner dan masak", "Kelompok kecil"],
  "saya/kamar/profil-teman-memuat": ["Profil teman sekamar"],
  "saya/kamar/profil-teman-gagal": ["Profil belum bisa dimuat.", "Coba lagi"],
  "saya/kamar/profil-teman-belum-mengisi": ["Belum mengisi kuesioner"],
  "saya/kamar/bantuan": ["Hana", "Panitia kamar", "Telepon", "WhatsApp"],
  "saya/kamar/bantuan-nomor-belum-ada": ["Nomornya belum tercatat. Temui di meja panitia."],
  "saya/perjalanan": ["Stasiun Tugu Yogyakarta · 09.00", "Buka peta", "Tunjukkan KTP saat naik kereta.", "Check-in 17.30 · Kamar 214", "Koordinator"],
  "saya/perjalanan/pulang": ["Lobi timur · Bus 2 · 10.00", "5 jam 37 menit", "20.37"],
  "saya/perjalanan/belum-diisi": ["Perjalanan belum diisi", "Kamu akan diberi kabar"],
  "saya/perjalanan/kumpul-berubah": ["Jam kumpul berubah · tadinya 09.00", "Stasiun Tugu Yogyakarta · 08.45"],
  "saya/perjalanan/memuat": ["Berangkat · Sel, 5 Jan"],
  "saya/perjalanan/offline": ["Offline. Data terakhir 08.20."],
  "saya/perjalanan/hubungi": ["Hubungi koordinator", "Telepon"],
  "saya/panduan": ["PELATIHAN", "Jejak karbon", "Denah venue", "Tata tertib"],
  "saya/panduan/belum-ada-panitia": ["Jejak karbon"],
  "saya/panduan/offline": ["Tersedia offline"],
  "saya/panduan/menunggu": ["Menunggu pembaruan sistem", "Panduan tampil setelah pembaruan selesai."],
  "saya/panduan/denah-venue": ["Denah ini membantu menemukan ruang sesi dan jalan antar ruangan."],
  "saya/panduan/hotel-fasilitas": ["Hotel dan fasilitas"],
  "saya/panduan/dress-code": ["Dress code berbeda di tiap hari acara."],
  "saya/panduan/tata-tertib": ["Buka berkas"],
  "saya/bantuan": ["CARA PAKAI", "Bagaimana cara absen?", "Absen hanya untuk sesi yang ditandai di Agenda.", "Buka Pengaturan", "MASIH BUTUH BANTUAN?", "Galih"],
};

describe("submenu Saya: semua layar terdaftar dirender", () => {
  it("tiap entri punya frame dan teks kunci", async () => {
    expect(LAYAR_SUBMENU).toHaveLength(Object.keys(TEKS_KUNCI).length);
    for (const entri of LAYAR_SUBMENU) {
      expect(entri.frame).toMatch(/^\d+$/);
      await buka(entri.pola);
      for (const t of TEKS_KUNCI[entri.pola]) {
        expect(screen.getAllByText((_, el) => el?.textContent === t || el?.textContent?.includes(t) === true).length, `${entri.pola}: ${t}`).toBeGreaterThan(0);
      }
      const isi = document.body.textContent ?? "";
      expect(isi, entri.pola).not.toMatch(/[—–!…]/);
      cleanup();
    }
  });
});

describe("interaksi", () => {
  it("Kamar: ketuk Sari membuka sheet profil, Escape menutup", async () => {
    await buka("saya/kamar");
    fireEvent.click(screen.getByRole("button", { name: /Sari, HR/ }));
    expect(screen.getByRole("dialog", { name: "Profil teman sekamar" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Kamar: Bantuan kamar membuka sheet kontak, tombol tutup menutup", async () => {
    await buka("saya/kamar");
    fireEvent.click(screen.getByRole("button", { name: "Bantuan kamar" }));
    expect(screen.getByRole("dialog", { name: "Bantuan kamar" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tutup" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Profil gagal: Coba lagi memuat ulang", async () => {
    vi.useFakeTimers();
    await buka("saya/kamar/profil-teman-gagal");
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(screen.getByRole("status", { name: "Memuat profil teman sekamar" })).toBeTruthy();
    await act(async () => { vi.advanceTimersByTime(800); });
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    vi.useRealTimers();
  });

  it("Perjalanan: tab Pulang mengganti langkah", async () => {
    await buka("saya/perjalanan");
    fireEvent.click(screen.getByRole("tab", { name: "Pulang · Jum, 8 Jan" }));
    expect(screen.getByText("Hotel ke Malang · 10.00, ke stasiun 14.00")).toBeTruthy();
    expect(screen.queryByText("Tiba di hotel")).toBeNull();
  });

  it("Perjalanan: Hubungi membuka sheet, Telepon memberi toast", async () => {
    await buka("saya/perjalanan");
    fireEvent.click(screen.getByRole("button", { name: "Hubungi" }));
    fireEvent.click(screen.getByRole("button", { name: "Telepon" }));
    expect(screen.getByText("Versi demo tidak menelepon Galih.")).toBeTruthy();
  });

  it("Panduan: baris tertaut ke isi panduan dan Jejak karbon", async () => {
    await buka("saya/panduan");
    const href = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(href).toContain("/dev-preview/wam2026-ui/app/saya/panduan/denah-venue");
    expect(href).toContain("/dev-preview/wam2026-ui/app/momen/jejak-karbon");
  });
});
