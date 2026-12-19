import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/panitia/absen",
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import { PenyediaDemo } from "../../../shell/Demo";
import { PenyediaToast } from "../../../ui/Toast";
import { AbsenSesi } from "./AbsenSesi";
import { AbsenTablet } from "./AbsenTablet";
import { AturAbsen } from "./AturAbsen";
import { LAYAR_ABSEN } from "./registri";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

const bungkus = (isi: ReactNode) => (
  <PenyediaDemo peranAwal="panitia">
    <PenyediaToast>{isi}</PenyediaToast>
  </PenyediaDemo>
);

async function tampil(isi: ReactNode) {
  await act(async () => {
    render(bungkus(isi));
  });
}

/** Teks kunci per frame. */
const KUNCI: Record<string, string[]> = {
  "49383": ["Absen sesi", "54 dari 60 hadir", "Belum hadir (6)", "Bagas"],
  "49492": ["Ketuk nama yang dicatat panitia untuk membatalkan.", "07.48 · Dicatat panitia"],
  "49593": ["Pilih sesi", "Rab · 08.00 sampai 12.00 · wajib", "Atur absen per sesi"],
  "49706": ["55 dari 60 hadir", "Bagas dicatat hadir", "Urungkan"],
  "49811": ["Batalkan hadir Bima?", "Bima kembali ke Belum hadir."],
  "49897": ["60 dari 60 hadir", "Semua sudah hadir"],
  "49957": ["Belum ada sesi dengan absen menyala"],
  "49996": ["Absen sesi"],
  "50078": ["Tidak ada koneksi. Daftar hadir mungkin belum yang terbaru."],
  "124145": ["Atur absen", "ABSEN AKTIF", "SESI RABU, 6 JAN", "Rehat kopi"],
  "42590": ["Absen mode tablet", "57", "YANG PERLU DIKETAHUI", "Mulai"],
  "42645": ["Hanya sesi dengan absen menyala. Sesi lain tidak muncul di sini."],
  "42752": ["Sari Rahma", "Pak Surya · BOD", "Tidak dikenali", "BARU SAJA"],
  "42834": ["Laras Wati · sudah hadir", "Membaca wajah", "Dimas"],
  "42930": ["Belum terdaftar", "Wajah ini belum dikenali. Belum terdaftar? Pakai Catat manual."],
  "43002": ["Belum yakin", "Mirip dua orang, jadi tidak dicatat. Hadapkan lagi, atau pakai Catat manual."],
  "43074": ["Hadapkan wajah ke kamera"],
  "43139": ["Absen belum dibuka", "Dibuka 07.30", "Catat hadir bisa setelah absen dibuka.", "Belum ada yang dicatat"],
  "43187": ["Absen sudah ditutup", "56", "93% peserta · Pemaparan departemen"],
  "43259": ["Izin kamera ditolak", "Coba lagi"],
  "47609": ["Browser ini tidak bisa membuka kamera"],
  "47537": ["Kamera sedang dipakai"],
  "47465": ["Kamera tidak ditemukan"],
  "43331": ["Tidak ada sinyal", "3 wajah menunggu sinyal", "08.09 · antre"],
  "43417": ["Untuk yang wajahnya belum terdaftar atau tidak terbaca.", "Ketik nama untuk mempersempit daftar."],
  "43557": ["Tutup absen sesi ini?", "Kamera berhenti mencatat. Catat manual masih bisa untuk koreksi."],
  "43652": ["Ringkasan sesi", "LEWAT WAJAH", "BELUM HADIR · 6"],
};

describe("registri absen", () => {
  it("27 entri, pola unik, semua panitia", () => {
    expect(LAYAR_ABSEN).toHaveLength(27);
    expect(new Set(LAYAR_ABSEN.map((e) => e.pola)).size).toBe(27);
    expect(LAYAR_ABSEN.every((e) => e.peran.includes("panitia"))).toBe(true);
  });

  for (const e of LAYAR_ABSEN) {
    it(`${e.pola} (${e.frame}) tampil dengan teks kunci`, async () => {
      const Komponen = e.komponen;
      await tampil(<Komponen param={{}} />);
      for (const t of KUNCI[e.frame] ?? []) expect(screen.getAllByText(t).length).toBeGreaterThan(0);
    });
  }
});

describe("absen sesi HP", () => {
  it("Catat hadir memindahkan orang, Urungkan mengembalikan", async () => {
    await tampil(<AbsenSesi />);
    fireEvent.click(screen.getByRole("button", { name: "Catat hadir Bagas" }));
    expect(screen.getByText("55 dari 60 hadir")).toBeTruthy();
    expect(screen.getByText("Bagas dicatat hadir")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Urungkan" }));
    expect(screen.getByText("54 dari 60 hadir")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Catat hadir Bagas" })).toBeTruthy();
  });

  it("tab Hadir, ketuk nama, konfirmasi Batalkan hadir", async () => {
    await tampil(<AbsenSesi />);
    fireEvent.click(screen.getByRole("tab", { name: "Hadir (54)" }));
    fireEvent.click(screen.getByRole("button", { name: /Bima, 07.52/ }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Batalkan hadir Bima?")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Batalkan hadir" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("53 dari 60 hadir")).toBeTruthy();
  });

  it("kotak Sesi membuka sheet Pilih sesi, tombol tutup menutup", async () => {
    await tampil(<AbsenSesi />);
    fireEvent.click(screen.getByRole("button", { name: /^Sesi Pemaparan/ }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Pemaparan departemen")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Tutup" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Cari nama menyaring daftar", async () => {
    await tampil(<AbsenSesi />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Cari nama" }), { target: { value: "eko" } });
    expect(screen.getByRole("button", { name: "Catat hadir Eko" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Catat hadir Bagas" })).toBeNull();
  });

  it("Atur absen: switch berfungsi dan kartu aktif mengikuti", async () => {
    await tampil(<AturAbsen />);
    const sarapan = screen.getByRole("switch", { name: "Absen Sarapan" });
    expect(sarapan.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(sarapan);
    expect(sarapan.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("switch", { name: "Absen Sarapan" }));
    fireEvent.click(screen.getByRole("switch", { name: "Absen Pemaparan departemen" }));
    expect(screen.queryByText("ABSEN AKTIF")).toBeNull();
  });
});

describe("absen tablet", () => {
  it("alur Mulai, Pindai, Selesai, Tutup absen, Ringkasan", async () => {
    await tampil(<AbsenTablet />);
    fireEvent.click(screen.getByRole("button", { name: "Mulai" }));
    expect(screen.getByText("Pak Surya · BOD")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Selesai" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Tutup absen sesi ini?")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Tutup absen" }));
    expect(screen.getByText("Ringkasan sesi")).toBeTruthy();
    expect(screen.getByText("BELUM HADIR · 6")).toBeTruthy();
  });

  it("Pilih sesi dari kotak sesi membuka dialog, Escape menutup", async () => {
    await tampil(<AbsenTablet awal="pindai" />);
    fireEvent.click(screen.getByRole("button", { name: /Pilih sesi$/ }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Catat manual menambah hadir dan Baru saja", async () => {
    await tampil(<AbsenTablet awal="pindai" />);
    fireEvent.click(screen.getByRole("button", { name: "Catat manual" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Catat hadir Bagas Aji" }));
    expect(screen.getByText("55")).toBeTruthy();
    expect(within(dialog).queryByRole("button", { name: "Catat hadir Bagas Aji" })).toBeNull();
  });

  it("galat kamera: Coba lagi kembali ke pratinjau", async () => {
    await tampil(<AbsenTablet awal="izin-ditolak" />);
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(screen.queryByText("Izin kamera ditolak")).toBeNull();
    expect(screen.getAllByText("Sari Rahma").length).toBeGreaterThan(0);
  });

  it("belum dibuka: Catat manual nonaktif", async () => {
    await tampil(<AbsenTablet awal="belum-dibuka" />);
    expect((screen.getByRole("button", { name: "Catat manual" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
