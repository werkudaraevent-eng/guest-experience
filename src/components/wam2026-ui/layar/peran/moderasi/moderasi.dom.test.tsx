import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/panitia/moderasi",
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import type { ComponentType } from "react";
import { PenyediaDemo } from "../../../shell/Demo";
import { PenyediaToast } from "../../../ui/Toast";
import type { PropsLayar } from "../../tipe";
import { LAYAR_MODERASI } from "./registri";

afterEach(() => cleanup());

function tampil(K: ComponentType<PropsLayar>) {
  return render(
    <PenyediaDemo peranAwal="panitia">
      <PenyediaToast><K param={{}} /></PenyediaToast>
    </PenyediaDemo>,
  );
}
const entri = (frame: string) => LAYAR_MODERASI.find((e) => e.frame === frame)!.komponen;
const tab = (nama: RegExp) => screen.getByRole("tab", { name: nama });

/** Teks kunci per frame desain. */
const KUNCI: Record<string, string[]> = {
  "51032": ["Dilaporkan (2)", "Disembunyikan (2)", "Rani · 07.40", "3 laporan", "“Ini foto saya tanpa izin”", "Bagas · Kemarin · 21.15"],
  "108320": ["Dilaporkan (3)", "Komentar Eko", "Di foto Rani · 10.15", "Yang di kiri itu siapa sih, ganggu foto aja", "Kasar atau menyinggung · 2"],
  "108462": ["Dilaporkan (2)", "Disembunyikan (3)", "Komentar disembunyikan"],
  "51101": ["Laras · Kemarin · 20.05", "Disembunyikan Galih · 09.05 · Tidak pantas", "Putri · Kemarin · 18.30", "Lainnya", "Disembunyikan Galih · 09.10 · Ada yang keberatan"],
  "108531": ["Disembunyikan (3)", "Disembunyikan Galih · 10.30 · Ada yang keberatan", "Laras · Kemarin · 20.05"],
  "51173": ["Sembunyikan foto ini?", "Pengunggah diberi kabar dengan alasan: Ada rekan yang tidak setuju.", "Alasan (opsional)", "29/200", "Hanya panitia yang melihat."],
  "108389": ["Sembunyikan komentar ini?", "Penulis diberi kabar dengan alasan: Ada yang keberatan.", "26/200"],
  "51246": ["Hapus foto ini?", "Foto hilang untuk semua dan tidak bisa dikembalikan. Pengunggah diberi kabar.", "0/200", "Hapus foto"],
  "108603": ["Hapus komentar ini?", "Komentar hilang untuk semua dan tidak bisa dikembalikan. Penulis diberi kabar.", "Hapus komentar"],
  "51322": ["Foto dari Rani", "Tutup"],
  "51386": ["Dilaporkan (1)", "Disembunyikan (3)", "Foto disembunyikan"],
  "51443": ["Dilaporkan (0)", "Tidak ada laporan", "Foto yang dilaporkan peserta muncul di sini."],
  "51487": ["Disembunyikan (0)", "Tidak ada foto yang disembunyikan", "Foto yang kamu sembunyikan muncul di sini."],
  "51531": ["Dilaporkan (0)", "Disembunyikan (0)"],
  "51588": ["Tidak ada koneksi. Daftar mungkin belum yang terbaru.", "Rani · 07.40"],
  "51661": ["Foto ini baru saja ditangani panitia lain. Daftar dimuat ulang."],
};

describe("Moderasi Momen: registri", () => {
  it("16 frame terdaftar, pola unik di bawah panitia/moderasi, tab Saya", () => {
    expect(LAYAR_MODERASI).toHaveLength(16);
    expect(new Set(LAYAR_MODERASI.map((e) => e.pola)).size).toBe(16);
    for (const e of LAYAR_MODERASI) {
      expect(e.pola.startsWith("panitia/moderasi")).toBe(true);
      expect(e.peran).toEqual(["panitia"]);
      expect(e.tab).toBe("saya");
    }
    expect(Object.keys(KUNCI).sort()).toEqual(LAYAR_MODERASI.map((e) => e.frame).sort());
  });

  for (const e of LAYAR_MODERASI) {
    it(`${e.frame} ${e.judul}`, async () => {
      await act(async () => { tampil(e.komponen); });
      expect(screen.getByRole("heading", { level: 1, name: "Moderasi Momen" })).toBeTruthy();
      for (const t of KUNCI[e.frame]) expect(screen.getAllByText(t).length).toBeGreaterThan(0);
    });
  }

  it("memuat memberi status memuat", async () => {
    await act(async () => { tampil(entri("51531")); });
    expect(screen.getByRole("status", { name: "Memuat daftar moderasi" })).toBeTruthy();
  });
});

describe("Moderasi Momen: interaksi", () => {
  it("Sembunyikan foto: sheet, pilih alasan, catatan, konfirmasi memindahkan ke Disembunyikan dan memberi toast", async () => {
    await act(async () => { tampil(entri("51032")); });
    const kartu = screen.getByRole("article", { name: "Foto Rani · 07.40" });
    fireEvent.click(within(kartu).getByRole("button", { name: "Sembunyikan" }));
    const sheet = screen.getByRole("dialog", { name: "Sembunyikan foto ini?" });
    expect(within(sheet).getByText("Pengunggah diberi kabar dengan alasan: Ada rekan yang tidak setuju.")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Tidak pantas" }));
    expect(within(sheet).getByText("Pengunggah diberi kabar dengan alasan: Tidak pantas.")).toBeTruthy();
    fireEvent.change(within(sheet).getByLabelText("Catatan"), { target: { value: "Cek dulu" } });
    expect(within(sheet).getByText("8/200")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Sembunyikan" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Foto disembunyikan")).toBeTruthy();
    expect(tab(/Dilaporkan/).textContent).toBe("Dilaporkan (1)");
    fireEvent.click(tab(/Disembunyikan/));
    expect(tab(/Disembunyikan/).textContent).toBe("Disembunyikan (3)");
    expect(screen.getByText("Disembunyikan Galih · 10.30 · Tidak pantas")).toBeTruthy();
  });

  it("Batal dan Escape menutup sheet tanpa perubahan", async () => {
    await act(async () => { tampil(entri("51173")); });
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(within(screen.getByRole("article", { name: "Foto Bagas · Kemarin · 21.15" })).getByRole("button", { name: "Sembunyikan" }));
    expect(screen.getByRole("dialog", { name: "Sembunyikan foto ini?" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(tab(/Dilaporkan/).textContent).toBe("Dilaporkan (2)");
  });

  it("Sembunyikan komentar memberi toast Komentar disembunyikan", async () => {
    await act(async () => { tampil(entri("108389")); });
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Sembunyikan" }));
    expect(screen.getByText("Komentar disembunyikan")).toBeTruthy();
    expect(tab(/Dilaporkan/).textContent).toBe("Dilaporkan (2)");
    expect(tab(/Disembunyikan/).textContent).toBe("Disembunyikan (3)");
  });

  it("Detail foto: ketuk foto membuka sheet, Sembunyikan berlanjut ke sheet sembunyikan", async () => {
    await act(async () => { tampil(entri("51032")); });
    fireEvent.click(screen.getByRole("button", { name: "Lihat foto dari Rani" }));
    const detail = screen.getByRole("dialog", { name: "Foto dari Rani" });
    expect(within(detail).getByText("07.40")).toBeTruthy();
    fireEvent.click(within(detail).getByRole("button", { name: "Sembunyikan" }));
    expect(screen.getByRole("dialog", { name: "Sembunyikan foto ini?" })).toBeTruthy();
  });

  it("Hapus foto dari Disembunyikan dan Tampilkan lagi mengubah daftar", async () => {
    await act(async () => { tampil(entri("51246")); });
    fireEvent.click(within(screen.getByRole("dialog", { name: "Hapus foto ini?" })).getByRole("button", { name: "Hapus foto" }));
    expect(screen.getByText("Foto dihapus")).toBeTruthy();
    expect(tab(/Disembunyikan/).textContent).toBe("Disembunyikan (1)");
    fireEvent.click(within(screen.getByRole("article", { name: "Foto Putri · Kemarin · 18.30" })).getByRole("button", { name: "Tampilkan lagi" }));
    expect(screen.getByText("Foto ditampilkan lagi")).toBeTruthy();
    expect(screen.getByText("Tidak ada foto yang disembunyikan")).toBeTruthy();
  });

  it("Hapus komentar dari kartu membuka sheet Hapus komentar", async () => {
    await act(async () => { tampil(entri("108531")); });
    fireEvent.click(within(screen.getByRole("article", { name: "Komentar Eko" })).getByRole("button", { name: "Hapus" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Hapus komentar ini?" })).getByRole("button", { name: "Hapus komentar" }));
    expect(screen.getByText("Komentar dihapus")).toBeTruthy();
    expect(screen.queryByText("Komentar Eko")).toBeNull();
  });

  it("tombol Kembali menuju hub panitia", async () => {
    await act(async () => { tampil(entri("51032")); });
    expect(screen.getByRole("link", { name: "Kembali" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/panitia");
  });
});
