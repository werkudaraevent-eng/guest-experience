import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/dev-preview/wam2026-ui/app", useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }) }));

import type { KeadaanHari } from "../../data/types";
import { PenyediaDemo } from "../../shell/Demo";
import { Tema } from "../../theme/Tema";
import { PenyediaToast } from "../../ui/Toast";
import { BerandaPeserta, type TampilBeranda } from "./Beranda";
import { LAYAR_PESERTA_INTI } from "./registri";

let keadaanDemo: KeadaanHari = "hari-2";
async function tampilkan(tampil?: TampilBeranda) {
  sessionStorage.setItem("wam2026-ui-demo", JSON.stringify({ peran: "peserta", keadaan: keadaanDemo }));
  await act(async () => {
    render(<Tema><PenyediaDemo><PenyediaToast><BerandaPeserta param={{}} tampil={tampil} /></PenyediaToast></PenyediaDemo></Tema>);
  });
}

afterEach(() => { cleanup(); sessionStorage.clear(); keadaanDemo = "hari-2"; });

describe("Beranda peserta", () => {
  it("Hari 2: sesi berlangsung, Misi, Jejak karbon, Momen, Sekitar hotel", async () => {
    await tampilkan();
    expect(screen.getByText("Pemaparan", { exact: false })).toBeTruthy();
    expect(screen.getByText(/Hari 2\/4\s+·\s+Kota Batu/)).toBeTruthy();
    expect(screen.getByText("320")).toBeTruthy();
    expect(screen.getByText("Jejak karbon")).toBeTruthy();
    expect(screen.getByText("Sekitar hotel · 3 km")).toBeTruthy();
  });

  it("H-3: hitung mundur dan ceklis persiapan", async () => {
    keadaanDemo = "h-3";
    await tampilkan();
    expect(screen.getByText("WERKUDARA ANNUAL MEETING")).toBeTruthy();
    expect(screen.getByText("21 hari lagi")).toBeTruthy();
    expect(screen.getByText("Persiapan berangkat").closest("a")?.getAttribute("href")).toContain("h0-persiapan");
  });

  it("Hari 1: kartu kereta dan Guess the Spot nonaktif", async () => {
    keadaanDemo = "hari-1";
    await tampilkan();
    expect(screen.getByText(/Hari 1\/4\s+·\s+Yogyakarta/)).toBeTruthy();
    expect(screen.getByText("Kereta ke Malang")).toBeTruthy();
    expect(screen.getByText("42")).toBeTruthy();
    const gts = screen.getByRole("button", { name: "Dibuka setelah kereta berangkat" }) as HTMLButtonElement;
    expect(gts.disabled).toBe(true);
  });

  it("sesudah acara: WAM Wrapped dibuka (12193), peringkat berlabel Misi", async () => {
    keadaanDemo = "sesudah";
    await tampilkan();
    expect(screen.getByText("WAM Wrapped sudah dibuka")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Lihat ceritamu" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/momen/wrapped");
    expect(screen.getByText(/Misi ke-2 dari 6 kelompok\s+·\s+4 dari 13 misi/)).toBeTruthy();
    expect(screen.getByText("Kamar 73%, Perjalanan 9%, Makan 18%")).toBeTruthy();
    expect(screen.getByText("12 baru")).toBeTruthy();
  });

  it("acara berakhir (7776): survei evaluasi dan kartu karbon ringkas", async () => {
    await tampilkan("berakhir");
    expect(screen.getByText("ACARA SELESAI")).toBeTruthy();
    expect(screen.getByText("5 menit · dibuka sampai 9 Jan")).toBeTruthy();
    expect(screen.getByText("Kamar 73%, Perjalanan 9%, Makan 18%")).toBeTruthy();
  });

  it.each<[TampilBeranda, string]>([
    ["kosong", "Agenda belum terbit"],
    ["selesai", "Hari ini selesai"],
    ["absen", "Absen wajah di pintu Aula Utama"],
    ["kumpul-berubah", "Kumpul besok jadi 08.15"],
    ["offline", "Offline. Data terakhir 07.38."],
    ["malam", "SELAMAT MALAM"],
  ])("keadaan %s", async (tampil, kunci) => {
    await tampilkan(tampil);
    expect(screen.getAllByText(kunci, { exact: false }).length).toBeGreaterThan(0);
  });

  it("memuat dan gagal, Coba lagi kembali ke skeleton", async () => {
    await tampilkan("memuat");
    expect(screen.getByRole("status", { name: "Memuat Beranda" })).toBeTruthy();
    cleanup();
    await tampilkan("gagal");
    expect(screen.getByText("Agenda belum dapat dimuat.")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Coba lagi" })[0]);
    expect(screen.getByRole("status", { name: "Memuat Beranda" })).toBeTruthy();
  });

  it("kartu game terpasang tanpa galat", async () => {
    for (const t of ["gts", "karaoke", "vote"] as TampilBeranda[]) {
      await tampilkan(t);
      expect(screen.getByText("Rani")).toBeTruthy();
      cleanup();
    }
  });

  it("registri: setiap entri punya frame dan pola literal Beranda unik", () => {
    expect(LAYAR_PESERTA_INTI.every((e) => e.frame.length > 0)).toBe(true);
    const literal = LAYAR_PESERTA_INTI.filter((e) => e.pola.startsWith("beranda/")).map((e) => e.pola);
    expect(new Set(literal).size).toBe(literal.length);
  });
});
