import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const jalur = "/dev-preview/wam2026-ui/admin/isi-acara";
vi.mock("next/navigation", () => ({
  usePathname: () => jalur,
  useRouter: () => ({ push: vi.fn(), back: vi.fn(), replace: vi.fn() }),
}));

import { Tema } from "../../../theme/Tema";
import type { PropsLayar } from "../../tipe";
import { InfoAcara } from "./InfoAcara";
import { Kamar } from "./Kamar";
import { Panduan } from "./Panduan";
import { PanitiaIntern, PanitiaWam } from "./PanitiaWam";
import { Perjalanan } from "./Perjalanan";
import { PermintaanReset } from "./PermintaanReset";
import { LAYAR_ISI_ACARA } from "./registri";
import { Rundown } from "./Rundown";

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

describe("registri isi-acara", () => {
  it("27 entri, satu per frame, menu Panitia WAM dan Isi acara sekali", () => {
    expect(LAYAR_ISI_ACARA).toHaveLength(27);
    expect(new Set(LAYAR_ISI_ACARA.map((e) => e.frame)).size).toBe(27);
    expect(LAYAR_ISI_ACARA.filter((e) => e.menu).map((e) => e.menu!.label)).toEqual(["Panitia WAM", "Isi acara"]);
  });
});

describe("Panitia WAM", () => {
  it("daftar 7 tokoh panitia orang.ts, chip seksi, tab permintaan reset", async () => {
    await tampil(PanitiaWam);
    expect(screen.getByText("Panitia WAM (7)")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Acara · 2" })).toBeTruthy();
    for (const n of ["Eko", "Salsa", "Maya", "Vina", "Bima"]) expect(screen.queryByText(n)).toBeNull();
    expect(screen.getByRole("link", { name: "Permintaan reset (3)" })).toBeTruthy();
    expect(screen.getByText("Belum punya akun WAM")).toBeTruthy();
  });

  it("tambah, ubah seksi, hapus", async () => {
    await tampil(PanitiaWam);
    fireEvent.change(screen.getByLabelText("Karyawan"), { target: { value: "Laras" } });
    fireEvent.click(screen.getByRole("button", { name: "Konsumsi" }));
    fireEvent.click(screen.getByRole("button", { name: "Tambah" }));
    expect(screen.getByText("Ditambahkan ke Panitia WAM.")).toBeTruthy();
    expect(screen.getByText("Panitia WAM (8)")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Ubah seksi Hana" }));
    fireEvent.change(screen.getByLabelText("Seksi Hana"), { target: { value: "Konsumsi" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(screen.getByRole("button", { name: "Konsumsi · 2" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Hapus Tiara" }));
    expect(screen.getByText("Panitia WAM (7)")).toBeTruthy();
  });

  it("BOD ditolak", async () => {
    await tampil(PanitiaWam);
    fireEvent.change(screen.getByLabelText("Karyawan"), { target: { value: "Pak Surya" } });
    fireEvent.click(screen.getByRole("button", { name: "Tambah" }));
    expect(screen.getByRole("alert").textContent).toContain("BOD tidak bisa menjadi Panitia WAM.");
  });

  it("kosong: acara belum ada dan belum ada panitia", async () => {
    await tampil(PanitiaWam, "kosong");
    expect(screen.getByText("Belum ada panitia")).toBeTruthy();
    expect(screen.getByText(/Acara WAM belum ada/)).toBeTruthy();
  });

  it("intern: izin skor menyala", async () => {
    await tampil(PanitiaIntern);
    expect(screen.getByText("Panitia dan intern (9)")).toBeTruthy();
    expect(screen.getByText("Intern · Acara")).toBeTruthy();
    fireEvent.click(screen.getByRole("switch", { name: "Intern boleh melihat skor sebelum Award Night" }));
    expect(screen.getByText("Izin disimpan. Intern sekarang bisa melihat skor game sebelum Award Night.")).toBeTruthy();
  });
});

describe("Permintaan reset", () => {
  it("konfirmasi lalu reset memindahkan Bagas ke selesai", async () => {
    await tampil(PermintaanReset);
    expect(screen.getAllByText("3 permintaan")).toHaveLength(2);
    const tombol = screen.getAllByRole("button", { name: /^Reset password/ });
    expect(tombol.filter((b) => (b as HTMLButtonElement).disabled)).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Reset password Bagas" }));
    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByText(/Password Bagas \(bagas@werkudara.com\) kembali ke password awal/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Atur ulang" }));
    expect(screen.getByText(/Bagas: Password kembali ke password awal/)).toBeTruthy();
    expect(screen.getByText("17 Des 09.30 · Galih")).toBeTruthy();
  });

  it("kosong", async () => {
    await tampil(PermintaanReset, "kosong");
    expect(screen.getByText("Tidak ada permintaan yang menunggu.")).toBeTruthy();
    expect(screen.getByText("Belum ada permintaan yang ditangani dalam 30 hari terakhir.")).toBeTruthy();
  });
});

describe("Rundown", () => {
  it("Hari 1: 11 sesi, saklar Absen dan Wajib berfungsi lewat Ubah sesi", async () => {
    await tampil(Rundown);
    expect(screen.getByText("11 sesi · 10 terbit · 1 draf")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Persiapan (2)" })).toBeTruthy();
    // Absen hanya di Pemaparan departemen (Hari 2): Hari 1 tanpa chip Absen dan Wajib; Opsional di Check-in.
    expect(screen.queryByText("Wajib")).toBeNull();
    expect(screen.getAllByText("Opsional").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Ubah Wall of Gratitude" }));
    const laci = screen.getByRole("dialog");
    fireEvent.click(within(laci).getByRole("switch", { name: "Wajib hadir" }));
    expect(within(laci).getByRole("switch", { name: "Absen untuk sesi ini" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(within(laci).getByRole("button", { name: "Simpan" }));
    expect(screen.getByText("Wajib")).toBeTruthy();
  });

  it("tambah sesi baru sebagai draf, lalu hapus", async () => {
    await tampil(Rundown);
    fireEvent.click(screen.getByRole("button", { name: "Tambah sesi" }));
    const laci = screen.getByRole("dialog");
    fireEvent.change(within(laci).getByLabelText("Judul"), { target: { value: "Briefing kelompok" } });
    fireEvent.change(within(laci).getByLabelText("Mulai"), { target: { value: "22.00" } });
    fireEvent.click(within(laci).getByRole("button", { name: "Tambah sesi" }));
    expect(screen.getByText("12 sesi · 10 terbit · 2 draf")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hapus Briefing kelompok" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Hapus sesi" }));
    expect(screen.getByText("11 sesi · 10 terbit · 1 draf")).toBeTruthy();
  });

  it("tab hari berganti", async () => {
    await tampil(Rundown);
    fireEvent.click(screen.getByRole("tab", { name: "Persiapan (2)" }));
    expect(screen.getByText("Persiapan berangkat")).toBeTruthy();
  });

  it("impor menolak baris tanpa jam", async () => {
    await tampil(Rundown, "impor");
    expect(screen.getByText(/1 dari 4 baris perlu diperbaiki/)).toBeTruthy();
    expect(screen.getByText("Jam kosong")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Simpan 4 sesi" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("geser jam 30 menit untuk 3 sesi", async () => {
    await tampil(Rundown, "geser");
    expect(screen.getByText("20.30 sampai 20.45 · tadinya 20.00 sampai 20.15")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Geser 3 sesi" }));
    expect(screen.getByText("3 sesi digeser +30 menit. Peserta dikabari.")).toBeTruthy();
    expect(screen.getByText("20.30", { selector: "span" })).toBeTruthy();
  });

  it("ubah jam menampilkan perubahan dan riwayat", async () => {
    await tampil(Rundown, "ubah");
    expect(screen.getByText(/Mulai: 18.15 jadi 18.30/)).toBeTruthy();
    expect(screen.getByText("diubah Yudha · Sel, 5 Jan 10.15 · dikabarkan ke 60 orang")).toBeTruthy();
  });

  it("ceklis persiapan 3 item", async () => {
    await tampil(Rundown, "ceklis");
    expect(screen.getByText("3 item (paling banyak 30)")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tambah item" }));
    expect(screen.getByText("4 item (paling banyak 30)")).toBeTruthy();
  });
});

describe("Kamar, Perjalanan, Panduan, Info acara", () => {
  it("Kamar: simpan lantai", async () => {
    await tampil(Kamar);
    expect(screen.getByText("35 kamar · 69 orang · 28 berlantai")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Lantai kamar 306"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan kamar 306" }));
    await tunggu(500);
    expect(screen.getByText("Kamar 306 tersimpan")).toBeTruthy();
  });

  it("Kamar belum terbit", async () => {
    await tampil(Kamar, "belum-terbit");
    expect(screen.getByText("Belum ada pembagian kamar")).toBeTruthy();
  });

  it("Perjalanan: langkah tanpa km dan kursi", async () => {
    await tampil(Perjalanan);
    expect(screen.getByText("1 langkah tanpa km")).toBeTruthy();
    expect(screen.getByText("Jarak belum diisi")).toBeTruthy();
    await tampil(Perjalanan, "kursi");
    expect(screen.getAllByText("Kursi · Kereta").length).toBeGreaterThan(0);
  });

  it("Panduan: kosong lalu buat empat", async () => {
    await tampil(Panduan, "kosong");
    fireEvent.click(screen.getByRole("button", { name: "Buat empat panduan" }));
    expect(screen.getByText("Tata tertib kegiatan")).toBeTruthy();
  });

  it("Info acara: galat isian", async () => {
    await tampil(InfoAcara, "galat");
    expect(screen.getByText("Periksa lagi isian yang bertanda merah.")).toBeTruthy();
    expect(screen.getByText("Tulis nama acara")).toBeTruthy();
    expect(screen.getByText("Check-out harus setelah check-in.")).toBeTruthy();
    expect(screen.getByText("Tandai final setelah keempat angka tagihan diisi.")).toBeTruthy();
  });
});
