import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let jalur = "/dev-preview/wam2026-ui/app/saya";
const push = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => jalur,
  useRouter: () => ({ back: vi.fn(), push }),
}));

import { AppShell, LayarApp } from "../../../shell";
import { LAYAR_PROFIL } from "./registri";
import { anggotaKelompok } from "../../../data/orang";

const DASAR = "/dev-preview/wam2026-ui/app/";

async function buka(path: string, peran = "peserta") {
  jalur = DASAR + path;
  sessionStorage.setItem("wam2026-ui-demo", JSON.stringify({ peran, keadaan: "hari-2" }));
  const galat = vi.spyOn(console, "error");
  await act(async () => {
    render(<AppShell><LayarApp /></AppShell>);
  });
  expect(screen.queryByText("Layar ini belum dibuat")).toBeNull();
  expect(galat).not.toHaveBeenCalled();
  galat.mockRestore();
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  push.mockReset();
});

describe("registri profil", () => {
  it("tiap entri punya frame dan pola unik per peran", () => {
    const kunci = LAYAR_PROFIL.map((e) => `${e.pola}|${e.peran.join(",")}`);
    expect(new Set(kunci).size).toBe(kunci.length);
    for (const e of LAYAR_PROFIL) expect(e.frame).toMatch(/^\d+$/);
  });
});

describe("Saya", () => {
  it("peserta: profil Rani, kartu kecil, menu, dan dialog Keluar", async () => {
    await buka("saya");
    expect(screen.getByText("Rani Wijaya")).toBeTruthy();
    expect(screen.getByText("Creative Designer · Divisi Kreatif")).toBeTruthy();
    expect(screen.getByText("Paralayang")).toBeTruthy();
    expect(screen.getByText("Kamar 214")).toBeTruthy();
    expect(screen.getByText("Klasemen WAM")).toBeTruthy();
    expect(screen.getByText("Terkunci")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Pengaturan" }).getAttribute("href")).toBe(DASAR + "saya/pengaturan");
    fireEvent.click(screen.getByRole("button", { name: "Keluar" }));
    expect(screen.getByRole("dialog", { name: "Keluar dari WAM?" })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Keluar" }).at(-1)!);
    expect(push).toHaveBeenCalledWith(DASAR + "masuk");
  });

  it("kartu Kelompok dan Kamar simetris: susunan sama (label, nilai, sub)", async () => {
    await buka("saya");
    const kartu = [screen.getByRole("link", { name: /KELOMPOKKU/ }), screen.getByRole("link", { name: /TEMAN SEKAMAR/ })];
    for (const k of kartu) expect(k.children.length).toBe(3);
    expect(kartu[0].textContent).toBe(`KELOMPOKKUParalayang${anggotaKelompok("paralayang").length} orang`);
    expect(kartu[1].textContent).toBe("TEMAN SEKAMARKamar 214Sari");
  });

  it("panitia: Galih, Tugu, Kamar 318, bagian PANITIA", async () => {
    await buka("saya", "panitia");
    expect(screen.getByText("Galih Saputra")).toBeTruthy();
    expect(screen.getByText("Koordinator · Divisi Operasional")).toBeTruthy();
    expect(screen.getByText("Tugu")).toBeTruthy();
    expect(screen.getByText("Kamar 318")).toBeTruthy();
    expect(screen.getByText("Lantai 3 · 2 orang")).toBeTruthy();
    expect(screen.getByText("2 perlu perhatian")).toBeTruthy();
  });

  it("BOD: Pak Surya, Data BOD, Per sesi", async () => {
    await buka("saya", "bod");
    expect(screen.getByText("Pak Surya")).toBeTruthy();
    expect(screen.getByText("Skor game")).toBeTruthy();
    expect(screen.getByText("Lihat daftar hadir")).toBeTruthy();
    expect(screen.getByText("Hanya untuk BOD")).toBeTruthy();
    // B11: tautan ke rute BOD yang terdaftar di registri peran.
    expect(screen.getByText("Skor game").closest("a")?.getAttribute("href")).toBe(DASAR + "bod/skor");
    expect(screen.getByText("Lihat daftar hadir").closest("a")?.getAttribute("href")).toBe(DASAR + "bod/kehadiran");
  });

  it("keadaan memuat, offline, galat, sheet foto profil", async () => {
    await buka("saya/memuat");
    expect(screen.getByRole("status", { name: "Memuat profil dan menu" })).toBeTruthy();
    cleanup();
    await buka("saya/offline");
    expect(screen.getByText("Offline. Data terakhir 07.38.")).toBeTruthy();
    cleanup();
    await buka("saya/galat");
    expect(screen.getByText("Layar ini belum dapat dibuka")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ke Beranda" })).toBeTruthy();
    cleanup();
    await buka("saya/foto-profil");
    const sheet = screen.getByRole("dialog", { name: "Foto profil" });
    expect(sheet.textContent).toContain("Pilih dari galeri");
    fireEvent.click(screen.getByRole("button", { name: "Tutup" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("Notifikasi", () => {
  it("daftar lengkap, sheet pengumuman terbuka dan tertutup", async () => {
    await buka("saya/notifikasi");
    expect(screen.getByText("BELUM DIBACA")).toBeTruthy();
    expect(screen.getByText("SEBELUMNYA")).toBeTruthy();
    expect(screen.getAllByRole("img", { name: "Belum dibaca" })).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: /Jalan ke Aula Utama lewat lobby timur/ }));
    expect(screen.getByRole("dialog", { name: "Pengumuman" }).textContent).toContain("Pengumuman panitia · 10.30");
    expect(screen.getAllByRole("img", { name: "Belum dibaca" })).toHaveLength(3);
    fireEvent.click(screen.getAllByRole("button", { name: "Tutup" }).at(-1)!);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("kosong, HP mati, memuat, galat, pengumuman", async () => {
    await buka("saya/notifikasi/kosong");
    expect(screen.getByText("Belum ada notifikasi")).toBeTruthy();
    cleanup();
    await buka("saya/notifikasi/hp-mati");
    expect(screen.getByText("Notifikasi di HP mati")).toBeTruthy();
    expect(screen.queryByText("SEBELUMNYA")).toBeNull();
    cleanup();
    await buka("saya/notifikasi/memuat");
    expect(screen.getByRole("status", { name: "Memuat notifikasi" })).toBeTruthy();
    cleanup();
    await buka("saya/notifikasi/galat");
    expect(screen.getByText("Belum dapat dimuat")).toBeTruthy();
    cleanup();
    await buka("saya/notifikasi/pengumuman");
    expect(screen.getByRole("dialog", { name: "Pengumuman" })).toBeTruthy();
  });
});

describe("Kelompokku", () => {
  it("Paralayang 10 anggota, Rani ditandai Kamu, pintasan", async () => {
    await buka("saya/kelompok");
    expect(screen.getByText("Kelompok 1 · 10 orang")).toBeTruthy();
    expect(screen.getByText("Belum ada koordinator")).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(10);
    expect(screen.getByText("Kamu")).toBeTruthy();
    expect(screen.getByText("Tidak ikut (rapat)")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Misi kelompok/ }).getAttribute("href")).toBe(DASAR + "saya/misi");
    expect(screen.getByRole("link", { name: /Bingo/ }).getAttribute("href")).toBe(DASAR + "game/night-bingo");
  });

  it("belum ditentukan", async () => {
    await buka("saya/kelompok/belum-ditentukan");
    expect(screen.getByText("Belum ada kelompok")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Hubungi panitia" })).toBeTruthy();
  });
});
