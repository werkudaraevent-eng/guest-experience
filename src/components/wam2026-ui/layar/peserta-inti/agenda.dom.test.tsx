import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/agenda",
  useRouter: () => ({ back: vi.fn(), push }),
}));

import type { KeadaanHari } from "../../data/types";
import { PenyediaDemo } from "../../shell/Demo";
import { Tema } from "../../theme/Tema";
import { PenyediaToast } from "../../ui/Toast";
import { cocokPola } from "../tipe";
import { Agenda } from "./Agenda";
import { DetailSesi, type TampilCeklis, type TampilDetail } from "./DetailSesi";
import { LAYAR_AGENDA } from "./registri-agenda";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  push.mockClear();
});

async function tampilkan(isi: ReactNode, keadaan: KeadaanHari = "hari-2") {
  sessionStorage.setItem("wam2026-ui-demo", JSON.stringify({ peran: "peserta", keadaan }));
  await act(async () => {
    render(<Tema><PenyediaDemo><PenyediaToast>{isi}</PenyediaToast></PenyediaDemo></Tema>);
  });
}

const detail = (id: string, tampil?: TampilDetail, ceklis?: TampilCeklis) => <DetailSesi param={{ id }} tampil={tampil} ceklis={ceklis} />;

describe("Agenda", () => {
  it("Hari 2: tab bawaan hari demo, status dan kartu cuaca; tab hari bisa diganti", async () => {
    await tampilkan(<Agenda />);
    expect(screen.getByText(/SHAPING TOMORROW\s+·\s+AGENDA/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Rab, 6 Jan, Hari 2" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Pemaparan departemen")).toBeTruthy();
    expect(screen.getByText("Sedang berlangsung")).toBeTruthy();
    expect(screen.getByText("Berawan, hujan sore").closest("a")?.getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/kondisi-batu");

    fireEvent.click(screen.getByRole("button", { name: "Kam, 7 Jan, Hari 3" }));
    expect(screen.getByText("Wahana Jatim Park 1")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Buka game" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/game/wahana");

    fireEvent.click(screen.getByRole("button", { name: "H-3, 2 Jan" }));
    expect(screen.getByText("Persiapan berangkat")).toBeTruthy();
    expect(screen.getByText("Ceklis 2/5")).toBeTruthy();
  });

  it("keadaan memuat, offline, belum terbit, tanpa sesi, jadwal berubah, dibatalkan, ceklis kosong", async () => {
    await tampilkan(<Agenda tampil="memuat" />);
    expect(screen.getByRole("status", { name: "Memuat agenda" })).toBeTruthy();
    cleanup();
    await tampilkan(<Agenda tampil="offline" />);
    expect(screen.getByText("Offline. Data terakhir 07.38.")).toBeTruthy();
    expect(screen.getByText("Kumpul di stasiun")).toBeTruthy();
    cleanup();
    await tampilkan(<Agenda tampil="belum-terbit" />);
    expect(screen.getByText("Agenda belum terbit")).toBeTruthy();
    cleanup();
    await tampilkan(<Agenda tampil="tanpa-sesi" />);
    expect(screen.getByText("Belum ada sesi hari ini")).toBeTruthy();
    expect(screen.getByText("Cerah")).toBeTruthy();
    cleanup();
    await tampilkan(<Agenda tampil="jadwal-berubah" />);
    expect(screen.getByText("Ada pembaruan jadwal")).toBeTruthy();
    expect(screen.getByText("Jam berubah")).toBeTruthy();
    expect(screen.getByText("14.30")).toBeTruthy();
    expect(screen.getByText("Teras lantai 2 · tadinya Lobi timur")).toBeTruthy();
    cleanup();
    await tampilkan(<Agenda tampil="dibatalkan" />);
    expect(screen.getByText("Dibatalkan")).toBeTruthy();
    cleanup();
    await tampilkan(<Agenda tampil="ceklis-kosong" />, "h-3");
    expect(screen.getByText("Belum ada ceklis")).toBeTruthy();
  });
});

describe("Detail sesi", () => {
  it("sheet Pemaparan: waktu, peta, ubin, sheet kecil jendela absen", async () => {
    await tampilkan(detail("h2-pemaparan"), "hari-1");
    const sheet = screen.getByRole("dialog", { name: "Pemaparan departemen" });
    expect(within(sheet).getByText("Rab, 6 Jan · 08.00 sampai 12.00 · 4 jam")).toBeTruthy();
    // Aula Utama ada di dalam hotel: tanpa Lihat di peta.
    expect(within(sheet).queryByRole("link", { name: "Lihat di peta" })).toBeNull();
    expect(within(sheet).getByText("DRESS CODE")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Absen lewat scan wajah di tablet pintu ruang." }));
    expect(screen.getByRole("dialog", { name: "Kapan absen dibuka?" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Mengerti" }));
    expect(screen.queryByRole("dialog", { name: "Kapan absen dibuka?" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tutup detail sesi" }));
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/agenda");
  });

  it("sub-rute memaksa chip Berikutnya (9299) dan Sedang berlangsung (10100), lepas dari jam demo", async () => {
    await tampilkan(detail("h2-pemaparan", "berikutnya"), "hari-1");
    expect(within(screen.getByRole("dialog", { name: "Pemaparan departemen" })).getByText("Berikutnya")).toBeTruthy();
    cleanup();
    await tampilkan(detail("h3-siapkan-award", "berlangsung"), "hari-3");
    expect(within(screen.getByRole("dialog", { name: "Siapkan untuk Award Night" })).getByText("Sedang berlangsung")).toBeTruthy();
  });

  it("hadir, tidak hadir dengan sheet hubungi panitia, dibatalkan, jadwal berubah, memuat", async () => {
    await tampilkan(detail("h2-pemaparan", "hadir"));
    expect(screen.getByText("Hadir 07.52")).toBeTruthy();
    cleanup();
    await tampilkan(detail("h2-pemaparan", "tidak-hadir"), "hari-3");
    expect(screen.getByText("Tidak tercatat hadir")).toBeTruthy();
    expect(screen.getAllByText("Selesai").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Hubungi panitia" }));
    expect(screen.getByText("Galih · Panitia")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Hubungi" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/saya/bantuan");
    cleanup();
    await tampilkan(detail("h2-sesi-kelompok", "dibatalkan"));
    expect(screen.getByText("Sesi ini dibatalkan.")).toBeTruthy();
    cleanup();
    await tampilkan(detail("h2-sesi-kelompok", "jadwal-berubah"));
    expect(screen.getByText("Jadwal berubah. Mulai 14.30, tadinya 14.00 · diubah Galih · 10.20")).toBeTruthy();
    expect(screen.getByText("Rab, 6 Jan · 14.30")).toBeTruthy();
    cleanup();
    await tampilkan(detail("h2-pemaparan", "memuat"));
    expect(screen.getByRole("status", { name: "Memuat detail sesi" })).toBeTruthy();
  });

  it("kartu game: Guess the Spot, Night Bingo berlangsung, Karaoke, Wahana", async () => {
    await tampilkan(detail("h1-gts-1"), "hari-1");
    expect(screen.getAllByText("Berikutnya").length).toBeGreaterThan(0);
    const gts = screen.getByRole("button", { name: "Dibuka setelah kereta berangkat" }) as HTMLButtonElement;
    expect(gts.disabled).toBe(true);
    expect(screen.queryByRole("link", { name: "Dibuka setelah kereta berangkat" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Lihat di peta" })).toBeNull();
    cleanup();
    await tampilkan(detail("h2-bingo", "berlangsung"));
    expect(screen.getByText("Sisa 00:42:40")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Buka papan" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/game/night-bingo");
    cleanup();
    await tampilkan(detail("h2-karaoke", "berlangsung"));
    expect(screen.getByText("41 dari 50 penonton sudah menilai")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Beri penilaian" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/game/karaoke");
    cleanup();
    await tampilkan(detail("h3-wahana"), "hari-3");
    expect(screen.getByText("Tutup 13.00")).toBeTruthy();
    // Jatim Park 1 di luar hotel: Lihat di peta langsung ke tandanya.
    expect(screen.getByRole("link", { name: "Lihat di peta" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/peta?titik=jatim-park-1");
    expect(screen.getByText("413")).toBeTruthy();
  });

  it("ceklis: centang lokal, Setuju semua jadi Semua siap, offline, semua tercentang", async () => {
    await tampilkan(detail("h0-persiapan", undefined, "biasa"), "h-3");
    expect(screen.getByText("CEKLIS · 2 DARI 5")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox", { name: "Baju tema dari panitia" }));
    expect(screen.getByText("CEKLIS · 3 DARI 5")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Setuju semua" }));
    expect(screen.getByText("Semua siap")).toBeTruthy();
    cleanup();
    await tampilkan(detail("h0-persiapan", undefined, "offline"), "h-3");
    expect(screen.getByText("Offline. Data terakhir 07.38.")).toBeTruthy();
    cleanup();
    await tampilkan(detail("h0-persiapan", undefined, "semua"), "h-3");
    expect(screen.getByText("CEKLIS · 5 DARI 5")).toBeTruthy();
  });
});

describe("registri Agenda", () => {
  it("semua frame tercatat dan contoh cocok dengan polanya", () => {
    const frame = LAYAR_AGENDA.flatMap((e) => e.frame.split(",").map((f) => f.trim()));
    const wajib = [
      "8387", "8150", "8240", "8289", "8338", "8436", "8485", "8534", "8583", "8632", "8681",
      "9299", "123089", "123218", "123374", "123510", "10209", "10100", "9991", "9882", "9773", "9664", "9555",
      "10385", "10716", "10569", "10860", "10933", "11054",
    ];
    for (const f of wajib) expect(frame).toContain(f);
    for (const e of LAYAR_AGENDA) if (e.contoh) expect(cocokPola(e.pola, e.contoh.split("/"))).not.toBeNull();
  });
});
