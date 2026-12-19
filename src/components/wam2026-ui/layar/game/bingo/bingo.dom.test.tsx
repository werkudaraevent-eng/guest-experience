import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/game/night-bingo",
  useRouter: () => ({ back: vi.fn(), push }),
}));

import { Tema } from "../../../theme/Tema";
import { PenyediaDemo } from "../../../shell/Demo";
import { PenyediaToast } from "../../../ui";
import { GarisPertama } from "./GarisPertama";
import { HasilDitinjau } from "./HasilDitinjau";
import { HasilDitolak } from "./HasilDitolak";
import { LayarHasilSah } from "./HasilSah";
import { Kamera } from "./Kamera";
import { KartuBerandaBingo } from "./KartuBerandaBingo";
import { Memeriksa } from "./Memeriksa";
import { PapanAwal, PapanCandidSah, PapanGaris } from "./Papan";
import { PembukaBingo, PembukaBingoRincian } from "./Pembuka";
import { Pratinjau } from "./Pratinjau";
import { LayarMisi } from "./SheetMisi";

const A = "/dev-preview/wam2026-ui/app/";

function bungkus(isi: ReactNode) {
  return render(
    <Tema>
      <PenyediaDemo>
        <PenyediaToast>{isi}</PenyediaToast>
      </PenyediaDemo>
    </Tema>,
  );
}

beforeEach(() => push.mockClear());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Night Bingo peserta", () => {
  it("P02 Pembuka: rincian tertutup lalu dibuka, Buka papan ke papan", () => {
    bungkus(<PembukaBingo />);
    expect(screen.getByText("Foto misi, bentuk garis")).toBeTruthy();
    expect(screen.getByText("Cara main")).toBeTruthy();
    const saklar = screen.getByRole("button", { name: "Lihat rincian aturan" });
    expect(saklar.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(saklar);
    expect(screen.getByRole("button", { name: "Sembunyikan rincian" }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("+150, +100, +50")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Buka papan" }));
    expect(push).toHaveBeenCalledWith(`${A}game/night-bingo/papan`);
  });

  it("P02b: rincian terbuka sejak awal", () => {
    bungkus(<PembukaBingoRincian />);
    expect(screen.getByText("Papan penuh 16 kotak")).toBeTruthy();
  });

  it("P03 Papan: angka tim dan ketuk kotak belum ke sheet misi", () => {
    bungkus(<PapanAwal />);
    expect(screen.getByText("375")).toBeTruthy();
    expect(screen.getByText("3/16")).toBeTruthy();
    expect(screen.getByRole("timer").textContent).toContain("Sisa 00:46:20");
    fireEvent.click(screen.getByRole("button", { name: /^Street Food/ }));
    expect(push).toHaveBeenCalledWith(`${A}game/night-bingo/papan/misi/street-food`);
  });

  it("hitung mundur berjalan tiap detik", () => {
    vi.useFakeTimers();
    bungkus(<PapanAwal />);
    act(() => { vi.advanceTimersByTime(2000); });
    expect(screen.getByRole("timer").textContent).toContain("Sisa 00:46:18");
  });

  it("P04 Sheet misi: syarat desain, petunjuk garis, Ambil foto bukti ke kamera", () => {
    bungkus(<LayarMisi param={{ misi: "street-food" }} />);
    expect(screen.getByRole("dialog", { name: "Street Food" })).toBeTruthy();
    expect(screen.getByText("Di area Batu Night Spectacular")).toBeTruthy();
    expect(screen.getByText("Kotak ini melengkapi Baris 1 (+300 pt).")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ambil foto bukti" }));
    expect(push).toHaveBeenCalledWith(`${A}game/night-bingo/kamera/street-food`);
  });

  it("P05 Kamera: Kilat saklar, jepret ke pratinjau", () => {
    bungkus(<Kamera param={{ misi: "street-food" }} />);
    expect(screen.getByText("Street Food · 75 pt")).toBeTruthy();
    const kilat = screen.getByRole("button", { name: "Kilat" });
    fireEvent.click(kilat);
    expect(kilat.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Ambil foto" }));
    expect(push).toHaveBeenCalledWith(`${A}game/night-bingo/papan/pratinjau/street-food`);
  });

  it("P06 Pratinjau: tiga anggota tertanda, ketuk mengubah tanda, Kirim bukti ke memeriksa", () => {
    bungkus(<Pratinjau param={{ misi: "street-food" }} />);
    expect(screen.getByRole("button", { name: "Rani · CRE" }).getAttribute("aria-pressed")).toBe("true");
    const bima = screen.getByRole("button", { name: "Bima · OPS" });
    expect(bima.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(bima);
    expect(bima.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Kirim bukti" }));
    expect(push).toHaveBeenCalledWith(`${A}game/night-bingo/papan/memeriksa/street-food`);
  });

  it("P07 Memeriksa: kotak Diperiksa, hasil keluar sesudah pemeriksaan", () => {
    vi.useFakeTimers();
    bungkus(<Memeriksa param={{ misi: "street-food" }} />);
    expect(screen.getByText("Memeriksa foto")).toBeTruthy();
    expect(screen.getByText("Diperiksa")).toBeTruthy();
    act(() => { vi.advanceTimersByTime(4000); });
    expect(push).toHaveBeenCalledWith(`${A}game/night-bingo/papan/garis-pertama`);
  });

  it("P08 Hasil sah Sharpshooter", () => {
    bungkus(<LayarHasilSah param={{ misi: "sharpshooter" }} />);
    expect(screen.getByText("Disetujui otomatis · 20.15")).toBeTruthy();
    expect(screen.getByText("Kotak Sharpshooter")).toBeTruthy();
    expect(screen.getAllByText("375").length).toBeGreaterThan(0);
  });

  it("P09 Garis pertama: kartu poin, Kembali ke papan menutup sheet", () => {
    bungkus(<GarisPertama />);
    expect(screen.getByText("Garis Bingo pertama")).toBeTruthy();
    expect(screen.getByText("+375")).toBeTruthy();
    expect(screen.getByText("Bonus garis lurus")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kembali ke papan" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("4/16")).toBeTruthy();
  });

  it("P10 Ditinjau: menunggu panitia, Tarik kiriman", () => {
    bungkus(<HasilDitinjau />);
    expect(screen.getByText("Menunggu panitia")).toBeTruthy();
    expect(screen.getByText("Dikirim Rani · 20.17")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tarik kiriman" }));
    expect(push).toHaveBeenCalledWith(`${A}game/night-bingo/papan/misi/candid-duo`);
  });

  it("P11 Ditolak: alasan, kesempatan, Foto ulang ke kamera", () => {
    bungkus(<HasilDitolak />);
    expect(screen.getByText("Lintasan atau wahana belum terlihat jelas di foto.")).toBeTruthy();
    expect(screen.getByText("Kesempatan kirim ulang: 4 dari 5")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Foto ulang" }));
    expect(push).toHaveBeenCalledWith(`${A}game/night-bingo/kamera/speed-gravity`);
  });

  it("P12 Papan garis: Ulangi ke P11, kotak belum membuka sheet di tempat", () => {
    bungkus(<PapanGaris />);
    expect(screen.getByText("750")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Speed & Gravity/ }));
    expect(push).toHaveBeenCalledWith(`${A}game/night-bingo/papan/ditolak`);
    fireEvent.click(screen.getByRole("button", { name: /^Maze Escape/ }));
    expect(screen.getByRole("dialog", { name: "Maze Escape" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("P13 Candid Duo sah: 825 poin dan toast", () => {
    bungkus(<PapanCandidSah />);
    expect(screen.getByText("825")).toBeTruthy();
    expect(screen.getByText("5/16")).toBeTruthy();
    expect(screen.getByText("Sah Candid Duo · +75 pt")).toBeTruthy();
  });

  it("P01 kartu Beranda", () => {
    bungkus(<KartuBerandaBingo />);
    expect(screen.getByText("Papan Kelompok Paralayang")).toBeTruthy();
    expect(screen.getByText("4 dari 16 kotak sah · 1 garis · 750 poin")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Buka papan" }).getAttribute("href")).toBe(`${A}game/night-bingo/papan/garis`);
  });
});
