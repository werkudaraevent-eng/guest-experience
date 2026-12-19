import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

let jalur = "/dev-preview/wam2026-ui/admin/modul-acara/kuis-live";
const dorong = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => jalur,
  useRouter: () => ({ push: dorong, back: vi.fn(), replace: vi.fn() }),
}));

import { Tema } from "../../../theme/Tema";
import type { PropsLayar } from "../../tipe";
import { GtsDaftar } from "./GtsDaftar";
import { GtsSlot } from "./GtsSlot";
import { KaraokeDaftar } from "./KaraokeDaftar";
import { KuisDaftar } from "./KuisDaftar";
import { KuisDetail } from "./KuisDetail";
import { LAYAR_MODUL_A } from "./registri";

const tunggu = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));

async function tampil(K: ComponentType<PropsLayar>, param: Record<string, string> = {}, keadaan?: string) {
  window.history.replaceState({}, "", keadaan ? `/x?keadaan=${keadaan}` : "/x");
  await act(async () => {
    render(<Tema><K param={param} /></Tema>);
  });
}

afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", "/x");
});

describe("registri 34 dan 34b", () => {
  it("27 entri, satu per frame, satu menu", () => {
    expect(LAYAR_MODUL_A).toHaveLength(27);
    expect(new Set(LAYAR_MODUL_A.map((e) => e.frame)).size).toBe(27);
    expect(LAYAR_MODUL_A.filter((e) => e.menu)).toHaveLength(1);
    expect(LAYAR_MODUL_A[0].menu).toEqual({ grup: "UNTUK PESERTA", label: "Modul acara" });
  });
});

describe("Kuis live", () => {
  it("daftar menampilkan dua kuis dan tab menyala", async () => {
    await tampil(KuisDaftar);
    expect(screen.getByText("Cara memakai")).toBeTruthy();
    expect(screen.getByText("Kuis WAM 2026")).toBeTruthy();
    expect(screen.getByText("Permainan 2 · Lobi terbuka")).toBeTruthy();
    expect(screen.getByText("Layar besar ••••k4Qz")).toBeTruthy();
    expect(screen.getByText("18 soal · 2 pengendali · 1 permainan")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Kuis live" }).getAttribute("aria-current")).toBe("page");
  });

  it("kosong: banner modul mati dan keadaan kosong", async () => {
    await tampil(KuisDaftar, {}, "kosong");
    expect(screen.getByText(/Modul mati\./)).toBeTruthy();
    expect(screen.getByText("Belum ada kuis")).toBeTruthy();
  });

  it("detail: ubah soal lalu simpan", async () => {
    jalur = "/dev-preview/wam2026-ui/admin/modul-acara/kuis-live/kuis-wam-2026";
    await tampil(KuisDaftar);
    cleanup();
    await tampil(KuisDetail, { id: "kuis-wam-2026" });
    expect(screen.getByText("Soal · 18")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Kuis live" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(screen.getByRole("button", { name: "Ubah soal 1" }));
    expect(screen.getByText("Soal 1 · level Mudah")).toBeTruthy();
    const soal = screen.getByLabelText("Soal") as HTMLTextAreaElement;
    fireEvent.change(soal, { target: { value: "Provinsi tempat Kota Batu berada?" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan soal" }));
    await tunggu(700);
    expect(screen.getByText("Provinsi tempat Kota Batu berada?")).toBeTruthy();
  });

  it("detail: hasil dan dialog hapus lewat keadaan", async () => {
    await tampil(KuisDetail, { id: "kuis-wam-2026" }, "hasil");
    expect(screen.getByText("Hasil permainan 1 · 6 kelompok, 60 anggota")).toBeTruthy();
    // Desain final: semua kelompok 10 anggota, sumbangan Jodipan memakai anggota Jodipan.
    expect(screen.getAllByText("10 anggota")).toHaveLength(6);
    expect(screen.getByText("Teddy")).toBeTruthy();
    expect(screen.queryByText("Laras")).toBeNull();
    cleanup();
    await tampil(KuisDetail, { id: "kuis-wam-2026" }, "hapus");
    expect(screen.getByText("Hapus kuis?")).toBeTruthy();
  });
});

describe("Guess the Spot", () => {
  it("daftar: sesi, bank foto, hapus spot", async () => {
    jalur = "/dev-preview/wam2026-ui/admin/modul-acara/guess-the-spot";
    await tampil(GtsDaftar);
    expect(screen.getByText("Bank foto · 30 spot")).toBeTruthy();
    expect(screen.getByText("Menampilkan 6 dari 30 spot")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hapus Taman Rekreasi Selecta" }));
    expect(screen.getByText("Hapus spot?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hapus spot" }));
    expect(screen.getByText("Bank foto · 29 spot")).toBeTruthy();
  });

  it("gagal simpan lalu coba lagi berhasil", async () => {
    await tampil(GtsDaftar, {}, "gagal-simpan");
    expect(screen.getByText("Spot belum tersimpan. Isianmu masih ada, coba simpan lagi.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    await tunggu(800);
    expect(screen.queryByText("Spot belum tersimpan. Isianmu masih ada, coba simpan lagi.")).toBeNull();
  });

  it("hapus diblok dan kosong", async () => {
    await tampil(GtsDaftar, {}, "hapus-diblok");
    expect(screen.getByText("Spot belum bisa dihapus")).toBeTruthy();
    cleanup();
    await tampil(GtsDaftar, {}, "kosong");
    expect(screen.getByText("Belum ada foto spot")).toBeTruthy();
  });

  it("slot: lima tingkat, kosongkan, unggah gagal", async () => {
    jalur = "/dev-preview/wam2026-ui/admin/modul-acara/guess-the-spot/slot/1";
    await tampil(GtsSlot, { sesi: "1" });
    expect(screen.getByText("Tingkat bonus · 64 keping")).toBeTruthy();
    expect(screen.getByText(/5 dari 5 slot terisi/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kosongkan slot tingkat 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Kosongkan slot" }));
    expect(screen.getByText(/4 dari 5 slot terisi/)).toBeTruthy();
    cleanup();
    await tampil(GtsSlot, { sesi: "1" }, "unggah-gagal");
    expect(screen.getByText("Sesi 1 · 4 dari 5 terunggah, 1 gagal")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Simpan 4 foto" })).toBeTruthy();
    cleanup();
    await tampil(GtsSlot, { sesi: "1" }, "kosong");
    expect(screen.getByText("Sesi 1 belum punya foto")).toBeTruthy();
  });
});

describe("Karaoke Battle", () => {
  it("urutan, ubah, hapus", async () => {
    jalur = "/dev-preview/wam2026-ui/admin/modul-acara/karaoke-battle";
    await tampil(KaraokeDaftar);
    expect(screen.getByText("Urutan tampil · 6 kelompok")).toBeTruthy();
    expect(screen.getByText("Bobot 60% dibagi rata, 30% per juri.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hapus penampilan Kelompok Jodipan" }));
    fireEvent.click(screen.getByRole("button", { name: "Hapus penampilan" }));
    expect(screen.getByText("Urutan tampil · 5 kelompok")).toBeTruthy();
  });

  it("kosong dan juri", async () => {
    await tampil(KaraokeDaftar, {}, "kosong");
    expect(screen.getByText("Belum ada penampilan")).toBeTruthy();
    cleanup();
    await tampil(KaraokeDaftar, {}, "juri");
    expect(screen.getByText("Pilih juri dari daftar BOD")).toBeTruthy();
  });
});
