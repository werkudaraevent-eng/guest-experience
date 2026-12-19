import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let jalur = "/dev-preview/wam2026-ui/app";
const dorong = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => jalur,
  useRouter: () => ({ back: vi.fn(), push: dorong }),
}));

import { AppShell, LayarApp } from "../../../shell";
import { LAYAR_KELOMPOK_MISI } from "./registri";
import { ambilToko, aturUlangToko } from "./toko";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  aturUlangToko();
  dorong.mockClear();
});

async function buka(path: string) {
  jalur = `/dev-preview/wam2026-ui/app/${path}`;
  sessionStorage.setItem("wam2026-ui-demo", JSON.stringify({ peran: "panitia", keadaan: "hari-2" }));
  const galat = vi.spyOn(console, "error").mockImplementation(() => {});
  await act(async () => {
    render(<AppShell><LayarApp /></AppShell>);
  });
  expect(galat).not.toHaveBeenCalled();
  galat.mockRestore();
}

const ada = (t: string | RegExp) => expect(screen.getAllByText(t).length).toBeGreaterThan(0);
const teksLarangan = /[\u2014\u2013!\u2026]/;

// Teks kunci tiap frame (teks persis desain).
const KUNCI: Record<string, string[]> = {
  "19780": ["Pilih yang mau dikerjakan.", "6 kelompok · 60 peserta", "MBTI, kuesioner, dan pimpinan", "Menu panitia lain belum dirancang di batch ini."],
  "19827": ["Cari peserta di semua kelompok", "Semua 10 orang", "Pimpinan 4 orang", "Semua peserta sudah masuk kelompok"],
  "21116": ["Memuat kelompok"],
  "20886": ["15 orang cocok dengan ra.", "Rani Wijaya", "Rangga", "Kirana", "Putra", "Indra"],
  "20995": ["2 peserta belum masuk kelompok.", "Contoh keadaan. Sekarang semua 60 peserta sudah punya kelompok."],
  "21055": ["Tiga perubahan terakhir.", "Rani dipindah dari Paralayang ke Coban Rondo", "Yudha, admin · Senin 09.30"],
  "72870": ["Campur tipe I dan E di tiap kelompok", "Pilih dasar pembagian. Sistem menyebar 60 peserta ke 6 kelompok berisi 10 orang."],
  "72956": ["Pratinjau pembagian", "GM 0 · HOD 2 · Leader 2", "GM 1 · HOD 2 · Leader 2", "Terbitkan kelompok", "Bagi ulang"],
  "73108": ["Terbitkan 6 kelompok?", "Semua 60 peserta langsung melihat kelompok dan anggotanya. Panitia masih bisa memindahkan orang sesudahnya."],
  "19990": ["Kelompok 1 · 5 pimpinan", "Belum ada koordinator", "Tidak ikut (rapat)", "Anggota"],
  "20106": ["Ganti nama kelompok", "Harus beda dari kelompok lain.", "10 dari 40"],
  "20242": ["Nama sudah dipakai", "4 dari 40"],
  "20705": ["Koordinator Paralayang", "Pilih satu anggota. Satu kelompok punya satu koordinator.", "Finance · HOD"],
  "20592": ["Dipindahkan. Rani sekarang di Coban Rondo.", "9 orang"],
  "20382": ["Pindahkan Rani", "Kreatif · sekarang di Paralayang", "Pindah ke", "Sekarang 10 orang"],
  "20464": ["Rani dari Paralayang ke Coban Rondo", "Coban Rondo jadi 12", "Coban Rondo jadi 12 orang, di luar 9 sampai 11. Tukar dengan satu anggota supaya ukuran tetap.", "Yoga bukan pimpinan, sama seperti Rani. Sebaran pimpinan tetap rata.", "Coban Rondo tetap 11 orang. Paralayang tetap 10 orang.", "Pindahkan tanpa tukar"],
  "20522": ["Pindahkan Rani?", "Rani dari Paralayang ke Coban Rondo. Yoga ikut pindah ke Paralayang."],
  "23854": ["Persetujuan Misi", "5 menunggu dari 4 kelompok", "Menu panitia lain belum dirancang."],
  "23911": ["5 kiriman dari 4 kelompok. Poin masuk ke kelompok, bukan ke pengirim.", "2 menunggu", "Dikirim oleh Dimas", "19.41", "Teman sebangku di kereta"],
  "24159": ["4 kiriman dari 4 kelompok. Poin masuk ke kelompok, bukan ke pengirim.", "Disetujui. +40 poin untuk Paralayang."],
  "24016": ["Kiriman misi", "Sate pertama di Batu", "Dimas, 19.41", "+40", "2 dari 2", "Lolos", "1 dari 2", "Setuju untuk Paralayang", "Poin +40 masuk ke Paralayang, bukan ke Dimas. Anggota lain tidak perlu mengirim lagi."],
  "24073": ["Tolak kiriman", "Pilih alasan. Kelompok membacanya dan bisa kirim ulang.", "Wajah belum jelas", "Catatan untuk Paralayang", "Tolak untuk Paralayang"],
  "24262": ["PAPAN MISI", "6 dari 13 misi · tambahan +30", "4 dari 13 misi", "Peringkat Misi dibuka di Award Night, Hari 3 pukul 18.00. Diperbarui 08.20"],
};

describe("registri kelompok-misi", () => {
  it("23 frame, pola unik, contoh untuk pola berparam", () => {
    expect(LAYAR_KELOMPOK_MISI).toHaveLength(23);
    expect(new Set(LAYAR_KELOMPOK_MISI.map((e) => e.pola)).size).toBe(23);
    expect(new Set(LAYAR_KELOMPOK_MISI.map((e) => e.frame)).size).toBe(23);
    for (const e of LAYAR_KELOMPOK_MISI) if (e.pola.includes(":")) expect(e.contoh).toBeTruthy();
    expect(LAYAR_KELOMPOK_MISI.map((e) => e.frame).sort()).toEqual(Object.keys(KUNCI).sort());
  });
});

describe("tiap layar tampil tanpa galat", () => {
  for (const e of LAYAR_KELOMPOK_MISI) {
    it(`${e.frame} ${e.judul}`, async () => {
      await buka(e.contoh ?? e.pola);
      for (const t of KUNCI[e.frame]) ada(t);
      expect(document.body.textContent ?? "").not.toMatch(teksLarangan);
    });
  }
});

describe("interaksi", () => {
  it("ganti nama: nama kembar memberi galat, nama baru tersimpan", async () => {
    await buka("panitia/kelompok/paralayang");
    fireEvent.click(screen.getByRole("button", { name: "Ganti nama" }));
    const dialog = screen.getByRole("dialog");
    const isian = within(dialog).getByLabelText("Nama kelompok");
    fireEvent.change(isian, { target: { value: "tugu" } });
    expect(within(dialog).getByText("Nama sudah dipakai")).toBeTruthy();
    expect((within(dialog).getByRole("button", { name: "Simpan" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(isian, { target: { value: "Para Terbang" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Simpan" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(ambilToko().nama.paralayang).toBe("Para Terbang");
    ada("Para Terbang");
  });

  it("atur koordinator: pilih Bagas lalu simpan", async () => {
    await buka("panitia/kelompok/paralayang");
    fireEvent.click(screen.getByRole("button", { name: "Atur koordinator" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("radio", { name: /Bagas/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Simpan koordinator" }));
    expect(ambilToko().koordinator.paralayang).toBe("bagas");
    expect(screen.queryByText("Belum ada koordinator")).toBeNull();
  });

  it("pindahkan ke Kayutangan: ringkasan, konfirmasi, lalu kembali ke detail", async () => {
    await buka("panitia/kelompok/paralayang/pindah/rani");
    fireEvent.click(screen.getByRole("radio", { name: /Kayutangan/ }));
    ada("Paralayang jadi 9 orang. Kayutangan jadi 11 orang. Keduanya masih di 9 sampai 11.");
    fireEvent.click(screen.getByRole("button", { name: "Lanjut" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Rani dari Paralayang ke Kayutangan.")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Pindahkan" }));
    expect(ambilToko().anggota.kayutangan).toContain("rani");
    expect(dorong).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/panitia/kelompok/paralayang");
  });

  it("Coban Rondo di luar batas membuka layar tukar", async () => {
    await buka("panitia/kelompok/paralayang/pindah/rani");
    fireEvent.click(screen.getByRole("radio", { name: /Coban Rondo/ }));
    fireEvent.click(screen.getByRole("button", { name: "Lanjut" }));
    expect(dorong).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/panitia/kelompok/paralayang/pindah/rani/tukar/coban-rondo");
  });

  it("tukar dengan Yoga menjaga ukuran kedua kelompok", async () => {
    await buka("panitia/kelompok/paralayang/pindah/rani/tukar/coban-rondo/konfirmasi");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Pindahkan" }));
    const t = ambilToko();
    expect(t.anggota["coban-rondo"]).toContain("rani");
    expect(t.anggota.paralayang).toContain("yoga");
    expect(t.anggota.paralayang).toHaveLength(10);
    expect(t.toast?.pesan).toBe("Dipindahkan. Rani sekarang di Coban Rondo.");
  });

  it("toast Batalkan mengembalikan Rani ke Paralayang", async () => {
    await buka("panitia/kelompok/paralayang/dipindahkan");
    expect(ambilToko().anggota.paralayang).toHaveLength(9);
    fireEvent.click(screen.getByRole("button", { name: "Batalkan" }));
    expect(ambilToko().anggota.paralayang).toContain("rani");
    ada("10 orang");
  });

  it("cari peserta menyaring dan tombol hapus mengosongkan", async () => {
    await buka("panitia/kelompok/cari");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "bagas" } });
    ada("1 orang cocok dengan bagas.");
    fireEvent.click(screen.getByRole("button", { name: "Hapus pencarian" }));
    expect(screen.queryByText(/orang cocok/)).toBeNull();
  });

  it("belum punya kelompok: pilih kelompok untuk Joko", async () => {
    await buka("panitia/kelompok/belum-punya");
    fireEvent.click(screen.getByRole("button", { name: "Pilih kelompok untuk Joko" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /Jodipan/ }));
    ada("1 peserta belum masuk kelompok.");
    ada("Joko masuk Jodipan.");
  });

  it("bagi kelompok: saklar mati, Bagi otomatis ke pratinjau, Terbitkan membuka konfirmasi", async () => {
    await buka("panitia/kelompok/bagi");
    const mbti = screen.getByRole("switch", { name: "MBTI" });
    fireEvent.click(mbti);
    expect(mbti.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Bagi otomatis" }));
    expect(dorong).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/panitia/kelompok/bagi/pratinjau");
    cleanup();
    await buka("panitia/kelompok/bagi/pratinjau");
    fireEvent.click(screen.getByRole("button", { name: "Terbitkan kelompok" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Terbitkan" }));
    expect(dorong).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/panitia/kelompok");
  });

  it("setuju kiriman mengurangi antrean dan bisa dibatalkan", async () => {
    await buka("panitia/misi/paralayang/sate-pertama");
    fireEvent.click(screen.getByRole("button", { name: "Setuju untuk Paralayang" }));
    expect(ambilToko().antrean).toHaveLength(4);
    ambilToko().toast?.batal?.();
    expect(ambilToko().antrean).toHaveLength(5);
  });

  it("tolak kiriman: pilih alasan lalu tolak", async () => {
    await buka("panitia/misi/paralayang/sate-pertama");
    fireEvent.click(screen.getByRole("button", { name: "Tolak" }));
    const dialog = screen.getByRole("dialog");
    const alasan = within(dialog).getByRole("radio", { name: "Bukan di lokasi" });
    fireEvent.click(alasan);
    expect(alasan.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(within(dialog).getByRole("button", { name: "Tolak untuk Paralayang" }));
    expect(ambilToko().antrean).toHaveLength(4);
    expect(dorong).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/panitia/misi");
  });

  it("toast disetujui: Batalkan mengembalikan kiriman", async () => {
    await buka("panitia/misi/disetujui");
    fireEvent.click(screen.getByRole("button", { name: "Batalkan" }));
    ada("5 kiriman dari 4 kelompok. Poin masuk ke kelompok, bukan ke pengirim.");
  });
});
