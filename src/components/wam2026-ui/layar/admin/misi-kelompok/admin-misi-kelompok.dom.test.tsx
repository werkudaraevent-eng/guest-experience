import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const jalur = "/dev-preview/wam2026-ui/admin/misi";
vi.mock("next/navigation", () => ({
  usePathname: () => jalur,
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
}));

import { Tema } from "../../../theme/Tema";
import type { PropsLayar } from "../../tipe";
import { KelompokAdmin } from "./KelompokAdmin";
import { KelompokBagi } from "./KelompokBagi";
import { KelompokImpor } from "./KelompokImpor";
import { MisiKelompok, MisiMandiri } from "./MisiDaftar";
import { MisiPengaturan } from "./MisiPengaturan";
import { MisiPeringkat } from "./MisiPeringkat";
import { MisiSemuaBukti } from "./MisiSemuaBukti";
import { MisiTinjauan } from "./MisiTinjauan";
import { LAYAR_MISI_KELOMPOK } from "./registri";
import { tokoKelompok, tokoMisi, ulangSemua } from "./toko";

const tunggu = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));

async function tampil(K: ComponentType<PropsLayar>, keadaan?: string) {
  window.history.replaceState({}, "", keadaan ? `/x?keadaan=${keadaan}` : "/x");
  await act(async () => {
    render(<Tema><K param={{}} /></Tema>);
  });
}

beforeEach(() => ulangSemua());
afterEach(() => {
  cleanup();
  window.history.replaceState({}, "", "/x");
});

describe("registri misi-kelompok", () => {
  it("24 entri, satu per frame, menu Misi dan Kelompok sekali", () => {
    expect(LAYAR_MISI_KELOMPOK).toHaveLength(24);
    expect(new Set(LAYAR_MISI_KELOMPOK.map((e) => e.frame)).size).toBe(24);
    expect(LAYAR_MISI_KELOMPOK.filter((e) => e.menu).map((e) => e.menu!.label)).toEqual(["Misi", "Kelompok"]);
  });
});

describe("Misi daftar", () => {
  it("tab Kelompok: 13 misi, 800 poin, 5 tema, tab Tinjauan (5)", async () => {
    await tampil(MisiKelompok);
    expect(screen.getByText("13 misi · 800 poin · 5 tema")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Tinjauan (5)" })).toBeTruthy();
    expect(screen.getByText("Semua anggota kelompok tampak di foto · maks 3 kirim per kelompok")).toBeTruthy();
    expect(screen.getByText("Selesai 4 dari 6 kelompok · menunggu 1 · ditolak 0")).toBeTruthy();
  });

  it("tab Mandiri: 6 misi, 330 poin", async () => {
    await tampil(MisiMandiri);
    expect(screen.getByText("6 misi · 330 poin · 2 tema")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Tinjauan (3)" })).toBeTruthy();
    expect(screen.getByText("Foto di Alun-Alun Batu, radius 150 m · Kam, 7 Jan 12.30 sampai 16.00 · maks 3 kirim per orang")).toBeTruthy();
  });

  it("misi baru: validasi lalu tersimpan", async () => {
    await tampil(MisiKelompok);
    fireEvent.click(screen.getByRole("button", { name: "Misi baru" }));
    const laci = screen.getByRole("dialog", { name: "Misi baru" });
    fireEvent.click(within(laci).getByRole("button", { name: "Simpan misi" }));
    expect(within(laci).getByText("Isi nama misi.")).toBeTruthy();
    fireEvent.change(within(laci).getByLabelText("Nama misi"), { target: { value: "Foto di Selecta" } });
    fireEvent.change(within(laci).getByLabelText("Poin"), { target: { value: "70" } });
    fireEvent.click(within(laci).getByRole("button", { name: "Simpan misi" }));
    await tunggu(700);
    expect(screen.queryByRole("dialog", { name: "Misi baru" })).toBeNull();
    expect(screen.getByText("Foto di Selecta")).toBeTruthy();
    expect(screen.getByText("14 misi · 870 poin · 5 tema")).toBeTruthy();
  });

  it("ubah lokasi membuka laci Alun-Alun Batu berisi lokasi dan jam", async () => {
    await tampil(MisiKelompok, "ubah-lokasi");
    const laci = screen.getByRole("dialog", { name: "Ubah misi" });
    expect((within(laci).getByLabelText("Nama tempat") as HTMLInputElement).value).toBe("Alun-Alun Batu");
    expect((within(laci).getByLabelText("Mulai (WIB)") as HTMLInputElement).value).toBe("07 Jan 2027, 12.30");
  });

  it("hapus misi lewat dialog", async () => {
    await tampil(MisiKelompok, "hapus");
    const dialog = screen.getByRole("alertdialog", { name: "Hapus misi?" });
    expect(within(dialog).getByText(/Foto kelompok lengkap keluar dari daftar misi semua kelompok/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Hapus misi" }));
    await tunggu(700);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByText("12 misi · 710 poin · 5 tema")).toBeTruthy();
  });

  it("kosong", async () => {
    await tampil(MisiKelompok, "kosong");
    expect(screen.getByText("Belum ada misi")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Misi (0)" })).toBeTruthy();
  });
});

describe("Misi tinjauan dan peringkat", () => {
  it("setujui menambah poin kelompok di peringkat", async () => {
    await tampil(MisiTinjauan);
    expect(screen.getAllByRole("article")).toHaveLength(5);
    fireEvent.click(screen.getAllByRole("button", { name: "Setujui" })[0]);
    await tunggu(700);
    expect(screen.getAllByRole("article")).toHaveLength(4);
    expect(tokoMisi.ambil().poin.kayutangan).toBe(290);
    cleanup();
    await tampil(MisiPeringkat);
    expect(screen.getByText("290 poin")).toBeTruthy();
  });

  it("tolak butuh alasan", async () => {
    await tampil(MisiTinjauan, "tolak");
    const isian = screen.getByLabelText("Alasan penolakan, dibaca peserta") as HTMLTextAreaElement;
    expect(isian.value).toBe("Foto kurang jelas, wajah di belakang tertutup.");
    fireEvent.change(isian, { target: { value: "" } });
    fireEvent.click(within(screen.getByRole("article", { name: /Tiga kelompok satu foto/ })).getByRole("button", { name: "Tolak" }));
    expect(screen.getByText("Tulis alasan penolakan.")).toBeTruthy();
    fireEvent.change(isian, { target: { value: "Baru dua orang dari kelompok lain." } });
    fireEvent.click(within(screen.getByRole("article", { name: /Tiga kelompok satu foto/ })).getByRole("button", { name: "Tolak" }));
    await tunggu(700);
    expect(screen.getAllByRole("article")).toHaveLength(4);
  });

  it("tinjauan kosong", async () => {
    await tampil(MisiTinjauan, "kosong");
    expect(screen.getByText("Tidak ada foto yang menunggu tinjauan")).toBeTruthy();
  });

  it("semua bukti: saring ditolak", async () => {
    await tampil(MisiSemuaBukti);
    fireEvent.click(screen.getByRole("button", { name: "Ditolak · 2" }));
    expect(screen.getByText("Alasan: Satenya belum tampak di foto.")).toBeTruthy();
    expect(screen.queryByText("Teman sekamar")).toBeNull();
  });

  it("peringkat: beri poin manual", async () => {
    await tampil(MisiPeringkat);
    expect(screen.getByText("Kelompok Cangar · +100")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Beri poin" }));
    expect(screen.getByText("Pilih kelompok.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Kelompok"), { target: { value: "tugu" } });
    fireEvent.click(screen.getByRole("button", { name: "Beri poin" }));
    await tunggu(700);
    expect(screen.getByText("Kelompok Tugu · +100")).toBeTruthy();
    expect(tokoMisi.ambil().poin.tugu).toBe(340);
  });

  it("pengaturan menunggu sistem menolak simpan", async () => {
    await tampil(MisiPengaturan, "menunggu-sistem");
    expect(screen.getByText(/Misi menunggu pembaruan sistem/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Simpan pengaturan" }));
    await tunggu(700);
    expect(screen.getByText("Belum bisa disimpan. Misi menunggu pembaruan sistem.")).toBeTruthy();
  });
});

describe("Kelompok", () => {
  it("tabel dan panel", async () => {
    await tampil(KelompokAdmin);
    expect(screen.getByText("6 kelompok")).toBeTruthy();
    expect(screen.getByText("Semua 10 orang")).toBeTruthy();
    expect(screen.getByText("4 anggota lain ada di bawah.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Pindahkan terpilih" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("pindahkan satu orang ke Kayutangan", async () => {
    await tampil(KelompokAdmin);
    fireEvent.click(screen.getByLabelText("Pilih Rani Wijaya"));
    fireEvent.click(screen.getByRole("button", { name: "Pindahkan 1 orang" }));
    const pop = screen.getByRole("dialog", { name: "Pindahkan Rani ke" });
    fireEvent.click(within(pop).getByRole("radio", { name: /Kayutangan/ }));
    fireEvent.click(within(pop).getByRole("button", { name: "Pindahkan" }));
    await tunggu(500);
    expect(screen.getByText("Dipindahkan. Rani sekarang di Kayutangan.")).toBeTruthy();
    expect(tokoKelompok.ambil().anggota.kayutangan).toContain("rani");
  });

  it("pindah massal memberi peringatan ukuran", async () => {
    await tampil(KelompokAdmin, "pindah-massal");
    const dialog = screen.getByRole("alertdialog", { name: "Pindahkan 3 orang ke Cangar" });
    expect(within(dialog).getByText("Kurang dari 9")).toBeTruthy();
    expect(within(dialog).getByText("Lebih dari 11")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Tetap pindahkan" }));
    await tunggu(500);
    expect(tokoKelompok.ambil().anggota.cangar).toHaveLength(13);
  });

  it("ganti nama: kembar ditolak, nama baru tersimpan", async () => {
    await tampil(KelompokAdmin);
    const isian = screen.getByLabelText("Nama kelompok 1");
    fireEvent.change(isian, { target: { value: "Tugu" } });
    expect(screen.getByText("Nama sudah dipakai")).toBeTruthy();
    expect(screen.getByText(/Perbaiki dulu: 1 nama kembar/)).toBeTruthy();
    fireEvent.change(isian, { target: { value: "Paralayang Batu" } });
    fireEvent.blur(isian);
    await tunggu(400);
    expect(tokoKelompok.ambil().nama.paralayang).toBe("Paralayang Batu");
  });

  it("galat, memuat, kosong", async () => {
    await tampil(KelompokAdmin, "galat");
    expect(screen.getByText(/Perbaiki dulu: 1 nama kembar dan 1 kelompok/)).toBeTruthy();
    cleanup();
    await tampil(KelompokAdmin, "memuat");
    expect(screen.getByText("Memuat kelompok")).toBeTruthy();
    cleanup();
    await tampil(KelompokAdmin, "kosong");
    expect(screen.getByText("Belum ada kelompok")).toBeTruthy();
  });

  it("impor: hasil cek contoh desain lalu simpan", async () => {
    await tampil(KelompokImpor);
    expect(screen.getByText("Satu orang satu kelompok.")).toBeTruthy();
    expect(screen.getByText("Pindah dari Kelompok 6. Koordinator baru.")).toBeTruthy();
    expect(screen.getByText("Kelompok 3 sudah punya koordinator di baris 4.")).toBeTruthy();
    expect(screen.getByText("Siap disimpan: 3 baris. Perlu diperbaiki: 2 baris.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Simpan impor" }));
    await tunggu(700);
    expect(tokoKelompok.ambil().anggota.tugu).toContain("yoga");
    expect(tokoKelompok.ambil().koordinator.tugu).toBe("yoga");
  });

  it("bagi kelompok: terbitkan", async () => {
    await tampil(KelompokBagi, "terbitkan");
    const dialog = screen.getByRole("alertdialog", { name: "Terbitkan 6 kelompok?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Terbitkan" }));
    await tunggu(700);
    expect(screen.getByText("Sudah terbit")).toBeTruthy();
  });
});
