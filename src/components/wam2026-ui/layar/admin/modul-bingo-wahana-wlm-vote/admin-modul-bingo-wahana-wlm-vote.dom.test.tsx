import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

let jalur = "/dev-preview/wam2026-ui/admin/modul-acara/night-bingo";
vi.mock("next/navigation", () => ({
  usePathname: () => jalur,
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
}));

import { Tema } from "../../../theme/Tema";
import type { PropsLayar } from "../../tipe";
import { BukaWrapped } from "./BukaWrapped";
import { NightBingo } from "./NightBingo";
import { PengaturanAiBingo } from "./PengaturanAiBingo";
import { PoinWlm } from "./PoinWlm";
import { LAYAR_MODUL_B } from "./registri";
import { Vote } from "./Vote";
import { Wahana } from "./Wahana";

const tunggu = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));

async function tampil(K: ComponentType<PropsLayar>, keadaan?: string) {
  window.history.replaceState({}, "", keadaan ? `/x?keadaan=${keadaan}` : "/x");
  await act(async () => {
    render(<Tema><K param={{}} /></Tema>);
  });
}

afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", "/x");
});

describe("registri 34b", () => {
  it("28 entri, satu per frame, tanpa menu", () => {
    expect(LAYAR_MODUL_B).toHaveLength(29);
    expect(new Set(LAYAR_MODUL_B.map((e) => e.frame)).size).toBe(29);
    expect(LAYAR_MODUL_B.every((e) => !e.menu)).toBe(true);
  });
});

describe("Night Bingo", () => {
  it("daftar 16 misi dan papan seimbang", async () => {
    await tampil(NightBingo);
    expect(screen.getByRole("heading", { level: 1, name: "Night Bingo" })).toBeTruthy();
    expect(screen.getByText("16 misi")).toBeTruthy();
    expect(screen.getByText("Papan seimbang")).toBeTruthy();
    expect(screen.getByText("Papan Kelompok Paralayang")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Night Bingo" }).getAttribute("aria-current")).toBe("page");
  });

  it("misi baru, ubah, hapus di memori", async () => {
    await tampil(NightBingo);
    fireEvent.click(screen.getByRole("button", { name: "Misi baru" }));
    const laci = screen.getByRole("dialog", { name: "Misi baru" });
    fireEvent.click(within(laci).getByRole("button", { name: "Tambah misi" }));
    expect(within(laci).getByText("Tulis nama misi")).toBeTruthy();
    fireEvent.change(within(laci).getByLabelText("Judul misi"), { target: { value: "Lompat Bersama" } });
    fireEvent.click(within(laci).getByRole("button", { name: "Tambah misi" }));
    await tunggu(700);
    expect(screen.getByText("17 misi")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Ubah Candid Duo" }));
    const ubah = screen.getByRole("dialog", { name: "Ubah misi" });
    expect((within(ubah).getByLabelText("Syarat untuk AI") as HTMLInputElement).value).toBe("2 anggota beda departemen");
    fireEvent.change(within(ubah).getByLabelText("Judul misi"), { target: { value: "Candid Trio" } });
    fireEvent.click(within(ubah).getByRole("button", { name: "Simpan misi" }));
    await tunggu(700);
    expect(screen.getAllByText("Candid Trio").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Hapus Team Power-Up" }));
    const d = screen.getByRole("alertdialog", { name: "Hapus misi?" });
    expect(within(d).getByText(/Papan belum seimbang sampai ada misi Chill pengganti/)).toBeTruthy();
    fireEvent.click(within(d).getByRole("button", { name: "Hapus misi" }));
    expect(screen.getByText("16 misi")).toBeTruthy();
    expect(screen.getByText("Belum seimbang")).toBeTruthy();
  });

  it("keadaan belum seimbang dan kosong", async () => {
    await tampil(NightBingo, "belum-seimbang");
    expect(screen.getByText(/Tukar lagi Sync Jump dan Speed & Gravity/)).toBeTruthy();
    cleanup();
    await tampil(NightBingo, "kosong");
    expect(screen.getByText("Belum ada misi")).toBeTruthy();
  });

  it("pengaturan AI: alasan tolak cepat bisa ditambah", async () => {
    jalur = "/dev-preview/wam2026-ui/admin/modul-acara/night-bingo/pengaturan-ai";
    await tampil(PengaturanAiBingo);
    expect(screen.getByText("Lokasi di luar area Batu Night Spectacular")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Night Bingo" }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(screen.getByRole("button", { name: "Tambah alasan" }));
    const isian = screen.getByLabelText("alasan");
    fireEvent.change(isian, { target: { value: "Wajah tertutup" } });
    fireEvent.keyDown(isian, { key: "Enter" });
    expect(screen.getByText("Wajah tertutup")).toBeTruthy();
    jalur = "/dev-preview/wam2026-ui/admin/modul-acara/night-bingo";
  });
});

describe("Wahana Jatim Park 1", () => {
  it("daftar utama dan cadangan", async () => {
    await tampil(Wahana);
    expect(screen.getByText("13 wahana utama")).toBeTruthy();
    expect(screen.getByText("1 wahana cadangan")).toBeTruthy();
  });

  it("gagal simpan lalu coba lagi berhasil", async () => {
    await tampil(Wahana, "gagal-simpan");
    const laci = screen.getByRole("dialog", { name: "Ubah wahana" });
    expect(within(laci).getByText("Wahana belum tersimpan. Sambungan terputus saat menyimpan.")).toBeTruthy();
    fireEvent.click(within(laci).getByRole("button", { name: "Coba lagi" }));
    await tunggu(700);
    expect(screen.queryByRole("dialog", { name: "Ubah wahana" })).toBeNull();
  });

  it("hapus wahana", async () => {
    await tampil(Wahana, "hapus");
    const d = screen.getByRole("alertdialog", { name: "Hapus wahana?" });
    fireEvent.click(within(d).getByRole("button", { name: "Hapus wahana" }));
    expect(screen.getByText("12 wahana utama")).toBeTruthy();
  });
});

describe("Kirim poin ke WLM", () => {
  it("kirim lalu urungkan, hanya state lokal", async () => {
    await tampil(PoinWlm);
    expect(screen.getByText("1.829")).toBeTruthy();
    expect(screen.getByText("Laras")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kirim ke WLM" }));
    fireEvent.click(within(screen.getByRole("alertdialog", { name: "Kirim poin ke WLM?" })).getByRole("button", { name: "Kirim sekarang" }));
    await tunggu(700);
    expect(screen.getByText("Terkirim ke WLM · Hari 3, 21.32")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Urungkan kiriman" }));
    fireEvent.click(within(screen.getByRole("alertdialog", { name: "Urungkan kiriman?" })).getByRole("button", { name: "Urungkan" }));
    await tunggu(700);
    expect(screen.getByRole("button", { name: "Kirim ke WLM" })).toBeTruthy();
  });

  it("belum bisa dikirim: tombol mati", async () => {
    await tampil(PoinWlm, "belum-bisa");
    expect((screen.getByRole("button", { name: "Kirim ke WLM" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Belum bisa dikirim")).toBeTruthy();
  });
});

describe("Vote", () => {
  it("daftar, duplikat, hapus", async () => {
    await tampil(Vote);
    expect(screen.getByText("Sesi vote · 4")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Duplikat Kostum terbaik" }));
    expect(screen.getByText("Sesi vote · 5")).toBeTruthy();
    expect(screen.getByText("Kostum terbaik (salinan)")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hapus Foto terbaik" }));
    const d = screen.getByRole("alertdialog", { name: "Hapus sesi vote?" });
    expect(within(d).getByText(/masih draf dan belum punya suara/)).toBeTruthy();
    fireEvent.click(within(d).getByRole("button", { name: "Hapus sesi" }));
    expect(screen.getByText("Sesi vote · 4")).toBeTruthy();
  });

  it("sesi baru tersimpan sebagai draf", async () => {
    await tampil(Vote, "sesi-baru");
    const laci = screen.getByRole("dialog", { name: "Sesi vote baru" });
    expect(within(laci).getByText("Daftar pilihan · 6 orang")).toBeTruthy();
    fireEvent.click(within(laci).getByRole("button", { name: "Simpan draf" }));
    await tunggu(700);
    expect(screen.getByText("Sesi vote · 5")).toBeTruthy();
  });

  it("gagal simpan: bobot 90%, diperbaiki lalu tersimpan", async () => {
    await tampil(Vote, "gagal-simpan");
    const laci = screen.getByRole("dialog", { name: "Ubah sesi vote" });
    expect(within(laci).getByText("Perubahan belum tersimpan. Jumlah bobot pemilih 90%, harus 100%.")).toBeTruthy();
    expect(within(laci).getByText("Jumlah bobot 90%. Ubah supaya 100%.")).toBeTruthy();
    fireEvent.change(within(laci).getByLabelText("Bobot Semua peserta"), { target: { value: "40%" } });
    expect(within(laci).queryByText(/Jumlah bobot pemilih/)).toBeNull();
    fireEvent.click(within(laci).getByRole("button", { name: "Simpan perubahan" }));
    await tunggu(700);
    expect(screen.queryByRole("dialog", { name: "Ubah sesi vote" })).toBeNull();
  });

  it("memuat dan kosong", async () => {
    await tampil(Vote, "memuat");
    expect(screen.getAllByRole("status").length).toBeGreaterThanOrEqual(5);
    cleanup();
    await tampil(Vote, "kosong");
    expect(screen.getByText("Belum ada sesi vote")).toBeTruthy();
  });
});

describe("Buka Wrapped (12441)", () => {
  it("belum dibuka, angka peserta, saklar membuka, tautan dari Poin WLM", async () => {
    await tampil(BukaWrapped);
    expect(screen.getByRole("heading", { level: 1, name: "Buka Wrapped" })).toBeTruthy();
    expect(screen.getByText("Belum dibuka")).toBeTruthy();
    for (const t of ["60", "57", "3", "Peserta", "Ikut", "Tidak ikut", "Kartu pembuka untuk Rani"]) expect(screen.getAllByText(t).length, t).toBeGreaterThan(0);
    expect(screen.getByRole("img", { name: "Pratinjau kartu pembuka WAM Wrapped untuk Rani Wijaya" })).toBeTruthy();
    const saklar = screen.getByRole("switch", { name: "Buka Wrapped untuk peserta" });
    expect(saklar.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(saklar);
    expect(saklar.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText("Sudah dibuka")).toBeTruthy();
    cleanup();
    await tampil(PoinWlm);
    expect(screen.getByRole("link", { name: "Buka Wrapped" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/admin/modul-acara/poin-wlm/buka-wrapped");
  });
});
