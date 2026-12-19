import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const dorong = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/momen/kamera",
  useRouter: () => ({ back: vi.fn(), push: dorong }),
}));

import { PenyediaToast } from "../../../ui/Toast";
import { LAYAR_POS, LAYAR_UNGGAH } from "./registri";

afterEach(() => {
  cleanup();
  dorong.mockReset();
});

const TEKS_KUNCI: Record<string, string[]> = {
  "13660": ["Momen baru", "Ambil foto, langsung terkirim ke semua peserta."],
  "13682": ["Momen baru", "Galeri HP"],
  "13704": ["Kamera belum diizinkan", "Izinkan", "Pilih dari galeri", "Foto dari kamera HP dan galeri tetap bisa dikirim tanpa izin ini."],
  "45438": ["Foto dibatalkan"],
  "45505": ["Offline · 2 foto antre", "Akan terkirim saat online"],
  "13419": ["Foto baru", "Tanpa", "Film", "Tag orang", "Tandai lokasi", "Kirim"],
  "122842": ["Foto baru"],
  "13467": ["Simpan fotomu ke galeri HP?", "Ketuk Aktifkan", "Kirim foto seperti biasa", "Aktifkan", "Nanti"],
  "13571": ["Pilih Simpan Gambar", "Pill Galeri HP menyala untuk foto berikutnya."],
  "14462": ["HP ini belum bisa menyimpan salinan asli. Fotomu tetap terkirim."],
  "44997": ["Foto 1 dari 4", "Terapkan ke semua foto", "Kirim · 4 foto"],
  "45065": ["7 orang ditandai", "Kirim · 7 tag"],
  "45114": ["3 dipilih", "Orang yang kamu tandai mendapat pemberitahuan.", "Pak Surya", "BOD", "Direksi", "Tanya setiap foto", "Selesai"],
  "45235": ["Fotoku", "Pilih", "Menunggu sinyal. Terkirim sendiri saat online.", "Antre", "Gagal", "Ditinjau", "Disembunyikan"],
  "45296": ["Memuat", "Simpan foto"],
  "45311": ["Foto belum bisa dimuat"],
  "14892": ["Sari · 10.02", "Foto", "Simpan foto"],
};

function paramDari(pola: string, contoh?: string): Record<string, string> {
  if (!contoh) return {};
  const p = pola.split("/");
  const c = contoh.split("/");
  return Object.fromEntries(p.flatMap((b, i) => (b.startsWith(":") ? [[b.slice(1), c[i]]] : [])));
}

function tampil(entri: (typeof LAYAR_UNGGAH)[number]) {
  const K = entri.komponen;
  return render(<PenyediaToast><K param={paramDari(entri.pola, entri.contoh)} /></PenyediaToast>);
}

describe("unggah foto: tiap layar terdaftar tampil dengan teks desain", () => {
  for (const entri of [...LAYAR_UNGGAH, ...LAYAR_POS]) {
    it(`${entri.pola} (frame ${entri.frame})`, () => {
      expect(entri.frame).toMatch(/^\d+$/);
      tampil(entri);
      const kunci = entri.pola === "momen/:id" ? ["Rani · 10.02", "Foto", "Simpan foto"] : TEKS_KUNCI[entri.frame] ?? [];
      for (const t of kunci) expect(screen.getAllByText(t).length).toBeGreaterThan(0);
    });
  }
});

describe("unggah foto: interaksi", () => {
  it("ketuk bingkai mengganti pratinjau Foto baru", () => {
    tampil(LAYAR_UNGGAH.find((e) => e.frame === "13419")!);
    const gambar = () => screen.getByAltText(/Pratinjau foto/) as HTMLImageElement;
    expect(gambar().getAttribute("src")).toContain("pra-ballroom-tanpa");
    fireEvent.click(screen.getByRole("button", { name: "Film" }));
    expect(gambar().getAttribute("src")).toContain("pra-ballroom-film");
    expect(screen.getByRole("button", { name: "Film" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Label" }));
    expect(gambar().getAttribute("src")).toContain("pra-ballroom-label");
  });

  it("ketuk bingkai di editor mengganti foto 1", () => {
    tampil(LAYAR_UNGGAH.find((e) => e.frame === "44997")!);
    fireEvent.click(screen.getByRole("button", { name: "Bingkai" }));
    expect((screen.getByAltText(/Foto 1 dari 4/) as HTMLImageElement).getAttribute("src")).toContain("pra-tim-bingkai");
  });

  it("Aktifkan di sheet Galeri HP menyalakan pill dan menutup sheet", () => {
    tampil(LAYAR_UNGGAH.find((e) => e.frame === "13467")!);
    expect(screen.getByRole("button", { name: "Galeri HP" }).getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Aktifkan" }));
    expect(screen.queryByText("Simpan fotomu ke galeri HP?")).toBeNull();
    expect(screen.getByRole("button", { name: "Galeri HP" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("tab iPhone di sheet mengganti langkah", () => {
    tampil(LAYAR_UNGGAH.find((e) => e.frame === "13467")!);
    fireEvent.click(screen.getByRole("tab", { name: "iPhone" }));
    expect(screen.getByText("Pilih Simpan Gambar")).toBeTruthy();
  });

  it("Tag orang: memilih Pak Surya menambah jumlah, Selesai menulis chip", () => {
    tampil(LAYAR_UNGGAH.find((e) => e.frame === "45114")!);
    fireEvent.click(screen.getByRole("button", { name: /Pak Surya/ }));
    expect(screen.getByText("4 dipilih")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Selesai" }));
    expect(screen.getByText("4 orang ditandai")).toBeTruthy();
    expect(screen.getByText("Kirim · 4 tag")).toBeTruthy();
  });

  it("Kirim di Foto baru kembali ke Momen dengan toast tersimpan di HP", async () => {
    vi.useFakeTimers();
    tampil(LAYAR_UNGGAH.find((e) => e.frame === "13419")!);
    fireEvent.click(screen.getByRole("button", { name: "Kirim" }));
    await act(async () => { vi.advanceTimersByTime(400); });
    expect(dorong).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/momen");
    expect(screen.getByText("Terkirim. Salinan asli juga tersimpan di HP.")).toBeTruthy();
    vi.useRealTimers();
  });

  it("Simpan foto di pemandang memunculkan toast", () => {
    tampil(LAYAR_UNGGAH.find((e) => e.frame === "14892")!);
    fireEvent.click(screen.getByRole("button", { name: "Simpan foto" }));
    expect(screen.getByText("Foto disimpan ke HP-mu")).toBeTruthy();
  });

  it("Gagal di Fotoku bisa dikirim ulang", () => {
    tampil(LAYAR_UNGGAH.find((e) => e.frame === "45235")!);
    fireEvent.click(screen.getByRole("button", { name: /kirim ulang/ }));
    expect(screen.queryByText("Gagal")).toBeNull();
    expect(screen.getAllByText("Antre").length).toBe(2);
  });
});
