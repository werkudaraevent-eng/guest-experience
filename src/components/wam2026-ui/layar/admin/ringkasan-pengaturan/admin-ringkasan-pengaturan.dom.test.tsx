import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

let jalur = "/dev-preview/wam2026-ui/admin/ringkasan";
const dorong = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => jalur,
  useRouter: () => ({ push: dorong, back: vi.fn(), replace: vi.fn() }),
}));

import { Tema } from "../../../theme/Tema";
import type { PropsLayar } from "../../tipe";
import { Fotografer } from "./Fotografer";
import { FotograferDetail } from "./FotograferDetail";
import { JejakKarbon, KarbonBerangkatSendiri, KarbonPengaturan } from "./JejakKarbon";
import { Pengaturan } from "./Pengaturan";
import { PetaSekitarHotel } from "./PetaSekitarHotel";
import { LAYAR_RINGKASAN_PENGATURAN } from "./registri";
import { Ringkasan } from "./Ringkasan";

const tunggu = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));

async function tampil(K: ComponentType<PropsLayar>, pola: string, keadaan?: string, param: Record<string, string> = {}) {
  jalur = `/dev-preview/wam2026-ui/admin/${pola}`;
  window.history.replaceState({}, "", keadaan ? `/x?keadaan=${keadaan}` : "/x");
  await act(async () => {
    render(<Tema><K param={param} /></Tema>);
  });
}

afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", "/x");
});

describe("registri halaman 33", () => {
  it("satu entri per frame, menu hanya di empat layar", () => {
    expect(LAYAR_RINGKASAN_PENGATURAN).toHaveLength(20);
    expect(new Set(LAYAR_RINGKASAN_PENGATURAN.map((e) => e.frame)).size).toBe(20);
    expect(LAYAR_RINGKASAN_PENGATURAN.filter((e) => e.menu).map((e) => e.menu!.label)).toEqual(["Ringkasan", "Pengaturan", "Fotografer", "Peta sekitar hotel"]);
  });
});

describe("Ringkasan", () => {
  it("angka, peringatan, dan tautan semua bagian", async () => {
    await tampil(Ringkasan, "ringkasan");
    expect(screen.getByRole("heading", { level: 1, name: "Ringkasan" })).toBeTruthy();
    expect(screen.getByText("WAM 2026 · 5 sampai 8 Jan 2027")).toBeTruthy();
    expect(screen.getByText("Terpisah dari panitia Pra WAM")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Isi acara · Kamar/ }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/admin/isi-acara/kamar");
    // Silent Meeting belum punya layar: kartu tampil sebagai info, tanpa tautan mati.
    expect(screen.getByText("Modul acara · Silent Meeting")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Modul acara · Silent Meeting/ })).toBeNull();
    expect(screen.getAllByRole("link").filter((a) => a.getAttribute("href")?.includes("/admin/")).length).toBeGreaterThanOrEqual(13);
  });

  it("belum ada acara", async () => {
    await tampil(Ringkasan, "ringkasan", "belum-ada-acara");
    expect(screen.getByText(/menunggu migrasi 202611200603/)).toBeTruthy();
    expect(screen.getByText("Menunggu migrasi")).toBeTruthy();
  });
});

describe("Pengaturan", () => {
  it("mode, penguji tambah dan hapus, modul", async () => {
    await tampil(Pengaturan, "pengaturan");
    expect(screen.getByText("Dipakai sekarang")).toBeTruthy();
    const pakai = screen.getByRole("button", { name: "Pakai mode ini" }) as HTMLButtonElement;
    expect(pakai.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText(/WAM 2026 \(uji\)/));
    expect(pakai.disabled).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Hapus Reza dari penguji" }));
    expect(screen.queryByRole("button", { name: "Hapus Reza dari penguji" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tambah" }));
    expect(screen.getByText("Ketik nama karyawan dulu.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Tambah penguji"), { target: { value: "Rani Wijaya" } });
    fireEvent.click(screen.getByRole("button", { name: "Tambah" }));
    expect(screen.getByRole("button", { name: "Hapus Rani dari penguji" })).toBeTruthy();

    const simpanModul = screen.getByRole("button", { name: "Simpan modul" }) as HTMLButtonElement;
    expect(simpanModul.disabled).toBe(true);
    fireEvent.click(screen.getByRole("switch", { name: "Survei" }));
    expect(screen.getByLabelText("Kuesioner survei")).toBeTruthy();
    expect(simpanModul.disabled).toBe(false);
    expect(screen.getByText("Gambar KV")).toBeTruthy();
  });

  it("modul diubah", async () => {
    await tampil(Pengaturan, "pengaturan", "modul-diubah");
    expect(screen.getByRole("switch", { name: "Misi dan poin" }).getAttribute("aria-checked")).toBe("true");
    expect((screen.getByRole("button", { name: "Simpan modul" }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("Fotografer", () => {
  it("daftar, tambah, tautan, cabut, hapus", async () => {
    await tampil(Fotografer, "fotografer");
    expect(screen.getByRole("heading", { level: 2, name: "Rizky Pratama" })).toBeTruthy();
    expect(screen.getByText("Lina Studio")).toBeTruthy();
    expect(screen.getByText("Opening dan introduction · 5 Jan (142)")).toBeTruthy();

    fireEvent.click(screen.getAllByRole("button", { name: "Tambah fotografer" })[0]);
    const laci = screen.getByRole("dialog", { name: "Tambah fotografer" });
    fireEvent.click(within(laci).getByRole("button", { name: "Simpan dan buat tautan" }));
    expect(within(laci).getByText("Isi nama fotografer.")).toBeTruthy();
    fireEvent.change(within(laci).getByLabelText("Nama fotografer"), { target: { value: "Sari Rahma" } });
    fireEvent.click(within(laci).getByRole("button", { name: "Simpan dan buat tautan" }));
    await tunggu(700);
    const tautan = screen.getByRole("dialog", { name: "Fotografer ditambahkan" });
    expect(within(tautan).getByText(/hanya ditampilkan sekali/)).toBeTruthy();
    fireEvent.click(within(tautan).getByRole("button", { name: "Sudah saya salin" }));
    expect(screen.getByRole("heading", { level: 2, name: "Sari Rahma" })).toBeTruthy();

    fireEvent.click(screen.getAllByRole("button", { name: "Cabut tautan" })[0]);
    const dialog = screen.getByRole("alertdialog", { name: "Cabut tautan Rizky Pratama?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cabut tautan" }));
    expect(screen.getByText("Tautan Rizky Pratama dicabut.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Hapus Arif Arsana" }));
    expect(screen.queryByRole("heading", { level: 2, name: "Arif Arsana" })).toBeNull();
  });

  it("kosong dan tautan langsung", async () => {
    await tampil(Fotografer, "fotografer", "kosong");
    expect(screen.getByText("Belum ada fotografer")).toBeTruthy();
    cleanup();
    await tampil(Fotografer, "fotografer", "tautan");
    expect(screen.getByText(/fg_k4Qz8Wm2Xr7Lp0Vd1Nb6Ty3Hs5Jc9Ae4Gu2Fo8Ri/)).toBeTruthy();
    // Buka halamannya menuju portal fotografer yang terdaftar (pola "" peran fotografer), bukan path mati.
    expect(screen.getByRole("link", { name: "Buka halamannya" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app?peran=fotografer&hari=hari-1");
  });

  it("detail: album dan foto", async () => {
    await tampil(FotograferDetail, "fotografer/rizky", undefined, { id: "rizky" });
    expect(screen.getByText("Lensa Kota · 248 foto")).toBeTruthy();
    expect(screen.getByText("6 foto disembunyikan")).toBeTruthy();
    expect(screen.getByText("80 tampil · 6 foto disembunyikan · album disembunyikan dari aplikasi")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tampilkan foto 09.34" }));
    expect(screen.getByText("5 foto disembunyikan")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hapus foto 20.04" }));
    expect(screen.queryByText("20.04 · Opening dan introduction")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Muat lagi" }));
    expect(screen.getByText("11.55 · Umum")).toBeTruthy();
  });
});

describe("Peta sekitar hotel", () => {
  it("daftar dan tambah titik", async () => {
    await tampil(PetaSekitarHotel, "peta-sekitar-hotel");
    expect(screen.getByText("Klub Bunga Theme Park Hotel")).toBeTruthy();
    expect(screen.getByText("24 titik")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sembunyikan Apotek Contoh" }));
    expect(screen.getByRole("button", { name: "Tampilkan Apotek Contoh" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Tambah titik" }));
    const laci = screen.getByRole("dialog", { name: "Tambah titik" });
    fireEvent.change(within(laci).getByLabelText("Tempel tautan Google Maps"), { target: { value: "https://maps.google.com/maps/place/Sate/@-7.8861,112.5230" } });
    expect(within(laci).getByText("Koordinat terbaca: -7.8861, 112.5230. 850 m dari hotel, di dalam batas peta.")).toBeTruthy();
    fireEvent.change(within(laci).getByLabelText("Nama tempat"), { target: { value: "Warung Baru" } });
    fireEvent.click(within(laci).getByRole("button", { name: "Simpan" }));
    await tunggu(700);
    expect(screen.getByText("25 titik")).toBeTruthy();
  });

  it("titik di luar 3 km ditolak", async () => {
    await tampil(PetaSekitarHotel, "peta-sekitar-hotel", "luar-3-km");
    const laci = screen.getByRole("dialog", { name: "Tambah titik" });
    expect(within(laci).getByText("Titik ini 3,2 km dari hotel, di luar batas peta")).toBeTruthy();
    expect((within(laci).getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("Jejak karbon", () => {
  it("ringkasan dan tab", async () => {
    await tampil(JejakKarbon, "jejak-karbon");
    expect(screen.getByText("Stasiun Tugu Yogyakarta → Malang · Tersimpan 16 Desember 09.12 WIB")).toBeTruthy();
    expect(screen.getByText("5,7 t · 73%")).toBeTruthy();
    expect(screen.getByText("129")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ringkasan" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Berangkat sendiri (4)" })).toBeTruthy();
  });

  it("memuat dan belum diatur", async () => {
    await tampil(JejakKarbon, "jejak-karbon", "memuat");
    expect(screen.getByRole("status", { name: "Memuat jejak karbon" })).toBeTruthy();
    cleanup();
    await tampil(JejakKarbon, "jejak-karbon", "belum-diatur");
    expect(screen.getByRole("link", { name: "Pengaturan acara · Perlu diisi" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Isi sekarang" }));
    expect(dorong).toHaveBeenCalledWith("/dev-preview/wam2026-ui/admin/jejak-karbon/pengaturan-acara");
  });

  it("berangkat sendiri: kembalikan ke rombongan", async () => {
    await tampil(KarbonBerangkatSendiri, "jejak-karbon/berangkat-sendiri", "kembalikan");
    expect(screen.getByText("Kembalikan ke rombongan?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ya, kembalikan Dewi ke rombongan" }));
    expect(screen.queryByText("Dari Solo")).toBeNull();
    expect(screen.getByRole("link", { name: "Berangkat sendiri (3)" })).toBeTruthy();
    expect((screen.getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("pengaturan acara: validasi lalu simpan", async () => {
    await tampil(KarbonPengaturan, "jejak-karbon/pengaturan-acara");
    expect(screen.getByText("62,7")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Jarak sekali jalan"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(screen.getByText("Isi jarak dalam angka.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Jarak sekali jalan"), { target: { value: "360" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    await tunggu(700);
    expect(screen.getByText("Jejak karbon disimpan.")).toBeTruthy();
  });
});
