import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/peta",
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import { PenyediaDemo } from "../../shell/Demo";
import { Tema } from "../../theme/Tema";
import { PenyediaToast } from "../../ui/Toast";
import { cocokPola } from "../tipe";
import { KondisiBatu } from "./KondisiBatu";
import { Peta } from "./Peta";
import { LAYAR_PETA } from "./registri-peta";

function bungkus(isi: ReactNode) {
  return render(<Tema><PenyediaDemo><PenyediaToast>{isi}</PenyediaToast></PenyediaDemo></Tema>);
}
const tombol = (nama: string | RegExp) => screen.getByRole("button", { name: nama });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Peta sekitar hotel", () => {
  it("normal: bilah atas, 78 tempat, kontrol, atribusi; pin membuka sheet tempat dengan Arah ke Google Maps", () => {
    bungkus(<Peta param={{}} />);
    expect(screen.getByRole("heading", { name: "Sekitar hotel" })).toBeTruthy();
    expect(tombol(/Semua\s*78/).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Data peta © kontributor OpenStreetMap")).toBeTruthy();
    expect(screen.getByText("1 km")).toBeTruthy();
    expect((tombol("Perkecil") as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(tombol("Jawa Timur Park 1, Wisata"));
    const sheet = screen.getByRole("region", { name: "Jawa Timur Park 1" });
    expect(within(sheet).getByText("418 m")).toBeTruthy();
    expect(within(sheet).getByText("garis lurus dari hotel, sekitar 5 menit jalan kaki")).toBeTruthy();
    expect(within(sheet).getByText("Setiap hari 08.30-16.30")).toBeTruthy();
    const arah = within(sheet).getByRole("link", { name: "Arah" });
    expect(arah.getAttribute("href")).toContain("google.com/maps/dir");
    expect(arah.getAttribute("target")).toBe("_blank");
    expect(arah.getAttribute("rel")).toContain("noopener");
    fireEvent.click(within(sheet).getByRole("button", { name: "Tutup" }));
    expect(screen.queryByRole("region", { name: "Jawa Timur Park 1" })).toBeNull();
  });

  it("filter Makan: pin bertumpuk jadi satu berlencana 2", () => {
    bungkus(<Peta param={{}} />);
    fireEvent.click(tombol(/Makan\s*12/));
    expect(tombol(/Makan\s*12/).getAttribute("aria-pressed")).toBe("true");
    expect(tombol(/2 tempat Makan/)).toBeTruthy();
  });

  it("Lokasiku: sheet izin lalu titik aktif", () => {
    bungkus(<Peta param={{}} />);
    fireEvent.click(tombol("Lokasiku"));
    const izin = screen.getByRole("dialog", { name: "Tampilkan lokasimu?" });
    expect(within(izin).getByText("Lokasimu hanya dipakai di HP ini dan tidak dikirim ke server.")).toBeTruthy();
    fireEvent.click(within(izin).getByRole("button", { name: "Izinkan" }));
    expect(tombol("Lokasiku").getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("img", { name: "Lokasimu" })).toBeTruthy();
  });

  it("sub-rute: pin dari tautan, di luar peta, daftar urut jarak", () => {
    const { unmount } = bungkus(<Peta param={{ idTempat: "jatim-park-1" }} />);
    expect(screen.getByRole("region", { name: "Jawa Timur Park 1" })).toBeTruthy();
    unmount();

    const luar = bungkus(<Peta param={{ idTempat: "stasiun-malang" }} />);
    expect(screen.getByText("DI LUAR PETA")).toBeTruthy();
    expect(screen.getByText("19-21 km")).toBeTruthy();
    luar.unmount();

    bungkus(<Peta param={{}} tampil="daftar" />);
    const baris = screen.getAllByRole("listitem");
    expect(baris[0].textContent).toContain("GMS Batu");
    expect(baris[baris.length - 1].textContent).toContain("AWANG-AWANG Sky Lounge");
    fireEvent.click(within(baris[1]).getByRole("button"));
    expect(screen.getByRole("region", { name: "Jawa Timur Park 1" })).toBeTruthy();
  });

  it("offline: pita, Arah nonaktif dengan toast", () => {
    bungkus(<Peta param={{}} tampil="offline" />);
    expect(screen.getByText("Kamu offline. Peta yang terbuka tetap tampil.")).toBeTruthy();
    const arah = tombol("Arah");
    expect(arah.getAttribute("aria-disabled")).toBe("true");
    expect(screen.getAllByText("Arah butuh internet").length).toBeGreaterThan(0);
  });

  it("memuat, gagal, kategori kosong", () => {
    const a = bungkus(<Peta param={{}} tampil="memuat" />);
    expect(screen.getByRole("status", { name: "Memuat peta" })).toBeTruthy();
    a.unmount();

    const b = bungkus(<Peta param={{}} tampil="gagal" />);
    expect(screen.getByText("Peta belum bisa dimuat")).toBeTruthy();
    fireEvent.click(tombol("Lihat daftar"));
    expect(screen.getAllByRole("listitem").length).toBe(9);
    b.unmount();

    bungkus(<Peta param={{}} tampil="kosong" />);
    expect(tombol(/Makan\s*0/).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("Belum ada tempat di kategori ini")).toBeTruthy();
    fireEvent.click(tombol("Lihat Semua"));
    expect(screen.queryByText("Belum ada tempat di kategori ini")).toBeNull();
    expect(tombol(/Semua\s*78/).getAttribute("aria-pressed")).toBe("true");
  });
});

describe("Kondisi Batu", () => {
  it("normal (hari 2), hujan, cerah, offline", () => {
    const a = bungkus(<KondisiBatu param={{}} />);
    expect(screen.getByRole("heading", { name: "Batu hari ini" })).toBeTruthy();
    expect(screen.getByText(/Rab 6 Jan\s+·\s+Kota Batu\s+·\s+diperbarui 08\.20/)).toBeTruthy();
    expect(screen.getByText("21°C")).toBeTruthy();
    expect(screen.getByText("Berawan")).toBeTruthy();
    expect(screen.getByText("Kini")).toBeTruthy();
    expect(screen.getByText("7 · Tinggi")).toBeTruthy();
    a.unmount();

    const b = bungkus(<KondisiBatu param={{}} tampil="hujan" />);
    expect(screen.getByText("Hujan ringan")).toBeTruthy();
    b.unmount();
    const c = bungkus(<KondisiBatu param={{}} tampil="cerah" />);
    expect(screen.getByText("Cerah")).toBeTruthy();
    c.unmount();
    bungkus(<KondisiBatu param={{}} tampil="offline" />);
    expect(screen.getByText("Offline. Data terakhir diperbarui 08.20.")).toBeTruthy();
  });

  it("gagal lalu Coba lagi memuat, belum tersedia", () => {
    vi.useFakeTimers();
    const a = bungkus(<KondisiBatu param={{}} tampil="gagal" />);
    expect(screen.getByText("Cuaca belum bisa dimuat")).toBeTruthy();
    fireEvent.click(tombol("Coba lagi"));
    expect(screen.getByRole("status", { name: "Memuat cuaca Kota Batu" })).toBeTruthy();
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.getByText("21°C")).toBeTruthy();
    a.unmount();

    bungkus(<KondisiBatu param={{}} tampil="belum" />);
    expect(screen.getByText("Cuaca belum tersedia")).toBeTruthy();
  });
});

describe("registri-peta", () => {
  it("pola literal sebelum berparam, contoh cocok, semua frame layar tercatat", () => {
    const iParam = LAYAR_PETA.findIndex((e) => e.pola.includes(":"));
    expect(LAYAR_PETA.slice(iParam + 1).filter((e) => e.pola.startsWith("peta")).length).toBe(0);
    const berparam = LAYAR_PETA[iParam];
    expect(cocokPola(berparam.pola, berparam.contoh!.split("/"))).toEqual({ idTempat: "jatim-park-1" });
    const frame = LAYAR_PETA.flatMap((e) => e.frame.split(",").map((f) => f.trim()));
    for (const f of ["2702", "3697", "3039", "3903", "3343", "4548", "5184", "5350", "5516", "5716", "86409", "86551", "86693", "86835", "86886", "87032", "87076"]) {
      expect(frame).toContain(f);
    }
  });
});
