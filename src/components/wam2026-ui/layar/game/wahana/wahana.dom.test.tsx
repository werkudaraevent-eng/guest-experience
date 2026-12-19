import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/game/wahana/daftar",
  useRouter: () => ({ back: vi.fn(), push }),
}));

import { PenyediaDemo } from "../../../shell/Demo";
import { Tema } from "../../../theme/Tema";
import { PenyediaToast } from "../../../ui";
import { DaftarWahanaLayar, DitolakBuktiLayar, FotokanTemanLayar, LAMA_PERIKSA, PratinjauBuktiLayar, SahBuktiLayar } from "./DaftarWahana";
import { KameraTemanLayar } from "./KameraWahana";
import { KartuBerandaWahana } from "./KartuBerandaWahana";
import { PembukaWahanaLayar } from "./PembukaWahana";
import { LAYAR_WAHANA } from "./registri";
import { setelUlangWahana } from "./toko";

function bungkus(isi: ReactNode) {
  return (
    <Tema>
      <PenyediaDemo>
        <PenyediaToast>{isi}</PenyediaToast>
      </PenyediaDemo>
    </Tema>
  );
}

async function tampil(isi: ReactNode) {
  await act(async () => {
    render(bungkus(isi));
  });
}

const kartu = (nama: string) => screen.getByText(nama, { selector: "span" }).closest("button") as HTMLButtonElement;

beforeEach(() => {
  setelUlangWahana();
  push.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Wahana Jatim Park 1", () => {
  it("registri: 15 frame peserta, pola unik, Hari 3, tanpa tab", () => {
    expect(LAYAR_WAHANA).toHaveLength(15);
    expect(new Set(LAYAR_WAHANA.map((e) => e.pola)).size).toBe(15);
    expect(new Set(LAYAR_WAHANA.map((e) => e.frame)).size).toBe(15);
    expect(LAYAR_WAHANA.every((e) => e.tab === null && e.keadaan === "hari-3")).toBe(true);
  });

  it("pembuka: cara main, poin, dan rincian aturan dibuka di tempat", async () => {
    await tampil(<PembukaWahanaLayar param={{}} />);
    expect(screen.getByText("Naik wahana, kumpulkan poin tim")).toBeTruthy();
    expect(screen.getByText("TANTANGAN WAHANA · JATIM PARK 1")).toBeTruthy();
    const pemicu = screen.getByRole("button", { name: /Lihat rincian aturan/ });
    expect(pemicu.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(pemicu);
    expect(screen.getByRole("button", { name: /Tutup rincian aturan/ }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Batas memegang slot tanpa foto")).toBeTruthy();
    expect(screen.getByText("45 menit")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Pilih wahana" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/game/wahana/daftar");
  });

  it("daftar: skor tim 413, 17 wahana sah, bonus, saringan tingkat", async () => {
    await tampil(<DaftarWahanaLayar param={{}} />);
    expect(screen.getByText("413")).toBeTruthy();
    expect(screen.getByText("17")).toBeTruthy();
    expect(screen.getByText("338 rata-rata + 75 bonus jelajah")).toBeTruthy();
    expect(screen.getByText("5 anggota lagi capai 2 wahana")).toBeTruthy();
    expect(screen.getByText("Ketuk untuk foto bukti")).toBeTruthy();
    expect(screen.getByText("Ketuk untuk fotokan teman")).toBeTruthy();
    expect(screen.getByText("Kamu selesai")).toBeTruthy();
    expect(screen.queryByText("Science Center")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Santai 100" }));
    expect(screen.queryByText("Gyroscope")).toBeNull();
    expect(screen.getByText("Sky Ride")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Bonus kompak/ }));
    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getByText("Belum 2 wahana: Dimas, Raka, Nadia, Fajar, Hendra")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("alur Flying Tornado: slotmu, kamera, ditolak 4 dari 5, lalu sah dan skor 413 ke 443", async () => {
    vi.useFakeTimers();
    await tampil(<DaftarWahanaLayar param={{}} />);
    fireEvent.click(kartu("Flying Tornado"));
    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getByText("Buka kamera, lalu titip HP-mu ke teman sebelum naik. Ia memotretmu dari luar pagar.")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Buka kamera bukti" }));
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/game/wahana/kamera/flying-tornado");
    cleanup();

    // kiriman pertama ditolak (rute ditolak menerapkan kiriman pertama)
    await tampil(<DitolakBuktiLayar param={{ wahana: "flying-tornado" }} />);
    expect(screen.getByText("Slot tetap dipegang. Kesempatan kirim ulang: 4 dari 5")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Foto ulang" }));
    expect(push).toHaveBeenLastCalledWith("/dev-preview/wam2026-ui/app/game/wahana/kamera/flying-tornado");
    cleanup();

    await tampil(<PratinjauBuktiLayar param={{ wahana: "flying-tornado" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Kirim bukti" }));
    expect(screen.getAllByText("Memeriksa foto").length).toBeGreaterThan(0);
    await act(async () => {
      vi.advanceTimersByTime(LAMA_PERIKSA + 10);
    });
    expect(screen.getByText("Sah")).toBeTruthy();
    expect(screen.getByText("413 → 443")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kembali ke wahana" }));
    expect(screen.getByText("443")).toBeTruthy();
    expect(screen.getByText("18")).toBeTruthy();
    expect(screen.getByText("Rata-rata 368 dari 10 anggota")).toBeTruthy();
    expect(screen.getByText("4 anggota lagi capai 2 wahana")).toBeTruthy();
  });

  it("sesudah sah: ambil slot Gold Mining lalu lepas", async () => {
    await tampil(<SahBuktiLayar param={{ wahana: "flying-tornado" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Kembali ke wahana" }));
    fireEvent.click(kartu("Gold Mining Coaster"));
    let sheet = screen.getByRole("dialog");
    expect(within(sheet).getByText("Sisa slot timmu: 1 dari 3")).toBeTruthy();
    expect(within(sheet).getByText("Kuota pribadimu: 2 dari 3 wahana")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Ambil slot ini" }));
    expect(screen.getAllByText("Slotmu").length).toBe(1);
    fireEvent.click(kartu("Gold Mining Coaster"));
    sheet = screen.getByRole("dialog");
    fireEvent.click(within(sheet).getByRole("button", { name: "Lepas slot" }));
    expect(screen.queryByText("Slotmu")).toBeNull();
  });

  it("fotokan teman: Froggy untuk Nadia, kamera teman, hasil ditinjau panitia", async () => {
    vi.useFakeTimers();
    await tampil(<FotokanTemanLayar param={{}} />);
    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getByText("Kamu masih memegang slot Flying Tornado. Kirim foto atau lepas dulu.")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: /Nadia/ }));
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/game/wahana/kamera/froggy/untuk/nadia");
    cleanup();

    await tampil(<KameraTemanLayar param={{ wahana: "froggy", teman: "nadia" }} />);
    expect(screen.getByText("Froggy · untuk Nadia")).toBeTruthy();
    expect(screen.getByText("Di area Jatim Park 1")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "2x" }));
    expect(screen.getByRole("button", { name: "2x" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Ambil foto" }));
    expect(push).toHaveBeenLastCalledWith("/dev-preview/wam2026-ui/app/game/wahana/daftar/bukti/froggy");
    cleanup();

    await tampil(<PratinjauBuktiLayar param={{ wahana: "froggy" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Kirim bukti" }));
    await act(async () => {
      vi.advanceTimersByTime(LAMA_PERIKSA + 10);
    });
    expect(screen.getByText("Menunggu panitia")).toBeTruthy();
    expect(screen.getByText("Foto kurang jelas. Panitia akan memeriksanya. Lanjut saja ke wahana lain.")).toBeTruthy();
  });

  it("kartu Beranda: teks desain P01", async () => {
    await tampil(<KartuBerandaWahana />);
    expect(screen.getByText("Sedang berlangsung")).toBeTruthy();
    expect(screen.getByText("17 wahana sah · 338 rata-rata + 75 bonus jelajah")).toBeTruthy();
    expect(screen.getByText("Slotmu sekarang: Flying Tornado")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Buka tantangan" })).toBeTruthy();
  });
});
