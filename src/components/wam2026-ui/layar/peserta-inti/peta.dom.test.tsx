import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

let cari = new URLSearchParams();
vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/peta",
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
  useSearchParams: () => cari,
}));

import { PenyediaDemo } from "../../shell/Demo";
import { Tema } from "../../theme/Tema";
import { PenyediaToast } from "../../ui/Toast";
import { SESI } from "../../data";
import { TEMPAT_LUAR_PETA } from "../../data/batu";
import { cocokPola } from "../tipe";
import { KondisiBatu } from "./KondisiBatu";
import { Peta } from "./Peta";
import { LAYAR_PETA } from "./registri-peta";
import { ID_HOTEL, TITIK_PETA, TITIK_SESI, tautanPeta } from "./PetaTitik";
import { FOKUS_HOTEL, ZOOM_MAKS, duniaDi, zoomDi } from "./peta-gerak";

function bungkus(isi: ReactNode) {
  return render(<Tema><PenyediaDemo><PenyediaToast>{isi}</PenyediaToast></PenyediaDemo></Tema>);
}
const tombol = (nama: string | RegExp) => screen.getByRole("button", { name: nama });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  cari = new URLSearchParams();
});

/** jsdom belum punya PointerEvent: kirim MouseEvent bertipe pointer dengan pointerId. */
function jari(el: Element, tipe: "pointerdown" | "pointermove" | "pointerup", id: number, x: number, y: number) {
  const e = new MouseEvent(tipe, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
  Object.defineProperty(e, "pointerId", { value: id });
  Object.defineProperty(e, "pointerType", { value: "touch" });
  act(() => { el.dispatchEvent(e); });
}
const areaPeta = () => tombol("Perbesar").closest("[data-kontrol]")!.parentElement!;
const perkecilMati = () => (tombol("Perkecil") as HTMLButtonElement).disabled;
const tungguBingkai = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });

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

describe("Peta: gerak jari, tanda Hotel, ?titik", () => {
  it("cubit dua jari memperbesar peta, bukan halaman; lepas di zoom 1 kembali ke overview", () => {
    bungkus(<Peta param={{}} />);
    const peta = areaPeta();
    expect(perkecilMati()).toBe(true);
    jari(peta, "pointerdown", 1, 150, 300);
    jari(peta, "pointerdown", 2, 250, 300);
    jari(peta, "pointermove", 2, 350, 300);
    expect(perkecilMati()).toBe(false);
    jari(peta, "pointerup", 1, 150, 300);
    jari(peta, "pointerup", 2, 350, 300);
    expect(perkecilMati()).toBe(false);
    // Cubit ke dalam sampai batas bawah, lalu lepas: overview lagi (skala 1 km tampil).
    jari(peta, "pointerdown", 1, 100, 300);
    jari(peta, "pointerdown", 2, 300, 300);
    jari(peta, "pointermove", 2, 110, 300);
    jari(peta, "pointerup", 1, 100, 300);
    jari(peta, "pointerup", 2, 110, 300);
    expect(perkecilMati()).toBe(true);
    expect(screen.getByText("1 km")).toBeTruthy();
  });

  it("geser satu jari di atas pin tidak membuka sheet; ketuk biasa membuka", () => {
    bungkus(<Peta param={{}} />);
    const pin = tombol("Jawa Timur Park 1, Wisata");
    jari(pin, "pointerdown", 1, 200, 280);
    jari(pin, "pointermove", 1, 240, 300);
    jari(pin, "pointerup", 1, 240, 300);
    fireEvent.click(pin);
    expect(screen.queryByRole("region", { name: "Jawa Timur Park 1" })).toBeNull();
    jari(pin, "pointerdown", 1, 200, 280);
    jari(pin, "pointerup", 1, 201, 281);
    fireEvent.click(pin);
    expect(screen.getByRole("region", { name: "Jawa Timur Park 1" })).toBeTruthy();
  });

  it("roda mouse memperbesar sampai batas maks; tombol + dan - tetap jalan", () => {
    bungkus(<Peta param={{}} />);
    const peta = areaPeta();
    act(() => { peta.dispatchEvent(new WheelEvent("wheel", { deltaY: -300, clientX: 195, clientY: 280, bubbles: true, cancelable: true })); });
    expect(perkecilMati()).toBe(false);
    for (let i = 0; i < 10; i++) act(() => { peta.dispatchEvent(new WheelEvent("wheel", { deltaY: -500, bubbles: true, cancelable: true })); });
    expect((tombol("Perbesar") as HTMLButtonElement).disabled).toBe(true);
    for (let i = 0; i < 4; i++) fireEvent.click(tombol("Perkecil"));
    expect(perkecilMati()).toBe(true);
  });

  it("tanda Hotel bisa diketuk dan membuka detailnya", () => {
    bungkus(<Peta param={{}} />);
    const hotel = tombol("Hotel, titik pusat peta");
    fireEvent.click(hotel);
    expect(hotel.getAttribute("aria-pressed")).toBe("true");
    const sheet = screen.getByRole("region", { name: "Hotel" });
    expect(within(sheet).getByText("TEMPAT MENGINAP")).toBeTruthy();
    expect(within(sheet).getByText("Kota Batu")).toBeTruthy();
    expect(within(sheet).getByRole("link", { name: "Arah" }).getAttribute("href")).toContain("google.com/maps/dir");
    expect(perkecilMati()).toBe(false);
  });

  it("?titik=<id>: buka detail tanda lalu terbang (zoom) ke sana; ?titik=hotel dan tempat di luar peta", async () => {
    cari = new URLSearchParams("titik=jatim-park-1");
    const a = bungkus(<Peta param={{}} />);
    expect(screen.getByRole("region", { name: "Jawa Timur Park 1" })).toBeTruthy();
    await tungguBingkai();
    expect(perkecilMati()).toBe(false);
    a.unmount();

    cari = new URLSearchParams(`titik=${ID_HOTEL}`);
    const b = bungkus(<Peta param={{}} />);
    expect(screen.getByRole("region", { name: "Hotel" })).toBeTruthy();
    await tungguBingkai();
    expect(perkecilMati()).toBe(false);
    b.unmount();

    cari = new URLSearchParams(`titik=${TEMPAT_LUAR_PETA.id}`);
    bungkus(<Peta param={{}} />);
    expect(screen.getByText("DI LUAR PETA")).toBeTruthy();
  });

  it("Lihat di peta hanya untuk sesi di luar hotel, dan tautannya memakai ?titik", () => {
    const dalamHotel = /hotel|aula|restoran|lobi|kamar|ruang|ballroom|teras|taman belakang|layar/i;
    for (const [idSesi, idTitik] of Object.entries(TITIK_SESI)) {
      const sesi = SESI.find((x) => x.id === idSesi);
      expect(sesi, idSesi).toBeTruthy();
      expect(sesi!.tempat.replace("Lalu bus ke hotel", "")).not.toMatch(dalamHotel);
      expect(idTitik === TEMPAT_LUAR_PETA.id || TITIK_PETA.some((t) => t.id === idTitik)).toBe(true);
    }
    for (const sesi of SESI) {
      if (dalamHotel.test(sesi.tempat) && !/^Lalu bus/.test(sesi.tempat)) expect(TITIK_SESI[sesi.id], sesi.id).toBeUndefined();
    }
    expect(tautanPeta("jatim-park-1")).toBe("/dev-preview/wam2026-ui/app/peta?titik=jatim-park-1");
  });

  it("geometri: zoom di sekitar kursor menjaga titik di bawahnya, batas zoom 1 sampai 4", () => {
    const u = { w: 390, h: 560 };
    const p = { x: 100, y: 200 };
    const sebelum = duniaDi(u, 1, FOKUS_HOTEL, p);
    const hasil = zoomDi(u, 1, FOKUS_HOTEL, p, 2);
    const sesudah = duniaDi(u, hasil.zoom, hasil.fokus, p);
    expect(sesudah.x).toBeCloseTo(sebelum.x);
    expect(sesudah.y).toBeCloseTo(sebelum.y);
    expect(zoomDi(u, 2, hasil.fokus, p, 99).zoom).toBe(ZOOM_MAKS);
    expect(zoomDi(u, 2, hasil.fokus, p, 0.2)).toEqual({ zoom: 1, fokus: FOKUS_HOTEL });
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
