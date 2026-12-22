import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/panitia/kuis",
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import { PenyediaDemo } from "../../../shell/Demo";
import { PenyediaToast } from "../../../ui/Toast";
import { KendaliKuis } from "./KendaliKuis";
import { MisiLapangan } from "./MisiLapangan";
import { LAYAR_KUIS } from "./registri";

function bungkus(isi: ReactNode) {
  return render(<PenyediaDemo><PenyediaToast>{isi}</PenyediaToast></PenyediaDemo>);
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  sessionStorage.clear();
});

const TEKS_KUNCI: Record<string, string[]> = {
  "44338": ["Kuis belum dibuka", "Lanjut: Buka lobi", "Kuis WAM 2026 · permainan 1 · 0 anggota"],
  "44361": ["Lobi terbuka · 0 dari 60 anggota", "Menunggu anggota bergabung"],
  "44384": ["Lobi terbuka · 60 dari 60 anggota", "Lanjut: Tutup lobi, mulai kuis"],
  "44407": ["Soal 7 dari 18 · Sedang · 14 dtk lagi", "Soal berjalan sampai waktu habis", "WAM 2026 berlangsung di kota mana?", "41 dari 60"],
  "44457": ["Jawaban dibuka · menunggu MC", "Lanjut: Bersiap soal 8", "Soal 7 dari 18 · Sedang · 74% benar", "Jawaban benar"],
  "44502": ["Papan skor · menunggu MC", "Setelah soal 5 dari 18", "Lanjut: Kartu level Sedang"],
  "44525": ["Dijeda · Soal 7 dari 18 · Sedang", "Lanjutkan soal", "Lanjutkan · 00:42"],
  "44575": ["Batalkan soal 7?", "Soal ini tidak dinilai, dan skor semua tim kembali seperti sebelum soal ini.", "Batal"],
  "44637": ["Soal 7 dibatalkan · menunggu MC", "Tidak dinilai"],
  "44660": ["Podium · menunggu MC", "1 dari 3 kelompok juara dibuka", "Lanjut: Buka kelompok juara #2"],
  "44683": ["Hasil tim dan rincian anggota ada di Admin WAM, Kuis live."],
  "44706": ["Koneksi terputus. Mencoba lagi.", "Soal berjalan sampai waktu habis"],
  "43731": ["AYO BERGABUNG", "Kuis WAM 2026", "53", "dari 60 anggota sudah bergabung", "CARBON sudah penuh", "7 dari 10", "9 dari 10"],
  "43884": ["Mudah", "15 detik per soal · benar 300 sampai 500 poin", "Bersiap. Tiap anggota menjawab di HP, skor tim adalah jumlah skor anggota."],
  "43914": ["Soal 7 dibuka dalam", "3"],
  "43936": ["WAM 2026 berlangsung di kota mana?", "Yogyakarta", "14", "dari 60 sudah menjawab"],
  "43991": ["Waktu habis", "58"],
  "44048": ["74%", "43 anggota", "Benar", "16% tertipu pilihan B", "Tercepat: Kelompok CARBON, 1,2 detik", "58 menjawab · 2 tidak menjawab"],
  "44132": ["Papan skor", "+8.420", "49.310", "41.260", "Setelah babak Sulit, 15 dari 18 soal. Berikutnya babak Sangat sulit, 40 detik per soal."],
  "44200": ["Selamat untuk tiga kelompok juara", "Hadiah diumumkan saat Award Night.", "Juara 1", "57.420", "56.180", "55.040"],
  "44250": ["Dijeda", "Waktu berhenti sebentar. MC akan melanjutkan."],
  "44312": ["Soal 7 dibatalkan", "Soal ini tidak dinilai. Skor semua tim tetap seperti sebelum soal ini."],
  "44761": ["Kerjakan misi", "+40 POIN", "Di luar area misi", "Kamu belum di Alun-Alun Batu. Dekati sampai radius 100 m.", "Kamera terkunci sampai lokasi aktif", "Ambil foto"],
  "44786": ["Izin lokasi ditolak", "Izinkan Lokasi untuk WAM di pengaturan browser, lalu coba lagi."],
  "44811": ["Lokasi mati", "Aktifkan lokasi"],
  "44836": ["Lokasi aktif", "Kamera belum diizinkan", "Izinkan kamera"],
  "44862": ["Detail misi", "Sudah ditutup", "Berlaku sampai Kam, 7 Jan, 16.00", "SYARAT DAPAT POIN", "Misi sudah ditutup"],
  "44898": ["Ditolak", "Percobaan 2 dari 2", "Alasan: Bukan di lokasi", "Batas kirim sudah tercapai"],
};

describe("registri kuis", () => {
  it("28 entri, frame unik, pola unik", () => {
    expect(LAYAR_KUIS).toHaveLength(28);
    expect(new Set(LAYAR_KUIS.map((e) => e.frame)).size).toBe(28);
    expect(new Set(LAYAR_KUIS.map((e) => `${e.pola}|${e.peran.join()}`)).size).toBe(28);
  });

  for (const e of LAYAR_KUIS) {
    it(`${e.frame} ${e.judul}`, () => {
      bungkus(<e.komponen param={{}} />);
      for (const t of TEKS_KUNCI[e.frame] ?? []) {
        expect(screen.getAllByText(t).length, t).toBeGreaterThan(0);
      }
    });
  }
});

describe("interaksi Kendali kuis", () => {
  it("buka lobi, anggota bergabung, mulai, soal habis, jawaban dibuka, papan skor, podium, selesai", () => {
    vi.useFakeTimers();
    bungkus(<KendaliKuis param={{}} />);
    fireEvent.click(screen.getByRole("button", { name: "Lanjut: Buka lobi" }));
    expect(screen.getByText("Lobi terbuka · 0 dari 60 anggota")).toBeTruthy();
    for (let i = 0; i < 6; i++) act(() => { vi.advanceTimersByTime(900); });
    expect(screen.getByText("Lobi terbuka · 60 dari 60 anggota")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lanjut: Tutup lobi, mulai kuis" }));
    expect(screen.getByText("Soal 7 dari 18 · Sedang · 14 dtk lagi")).toBeTruthy();
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.getByText("Soal 7 dari 18 · Sedang · 13 dtk lagi")).toBeTruthy();
    for (let i = 0; i < 14; i++) act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.getByText("Jawaban dibuka · menunggu MC")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Papan skor sekarang" }));
    expect(screen.getByText("Papan skor · menunggu MC")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lanjut: Kartu level Sedang" }));
    expect(screen.getByText("1 dari 3 kelompok juara dibuka")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lanjut: Buka kelompok juara #2" }));
    expect(screen.getByText("2 dari 3 kelompok juara dibuka")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lanjut: Buka kelompok juara #3" }));
    expect(screen.getAllByText("Kuis selesai").length).toBeGreaterThan(0);
  });

  it("jeda lalu lanjutkan, batalkan soal lewat konfirmasi", () => {
    bungkus(<KendaliKuis param={{}} awal="soal" />);
    fireEvent.click(screen.getByRole("button", { name: "Jeda" }));
    expect(screen.getByText("Dijeda · Soal 7 dari 18 · Sedang")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Lanjutkan soal" }));
    expect(screen.getByText("Soal berjalan sampai waktu habis")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Batalkan soal" }));
    const dialog = screen.getByRole("dialog", { name: "Batalkan soal 7?" });
    fireEvent.click(dialog.querySelector("button")!);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Soal 7 dibatalkan · menunggu MC")).toBeTruthy();
  });

  it("konfirmasi batal bisa ditutup dengan Batal", () => {
    bungkus(<KendaliKuis param={{}} awal="soal" konfirmasiBatal />);
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Soal berjalan sampai waktu habis")).toBeTruthy();
  });
});

describe("interaksi Misi lapangan", () => {
  it("Cek lagi memeriksa lokasi lalu menampilkan Lokasi aktif dan izin kamera", () => {
    vi.useFakeTimers();
    bungkus(<MisiLapangan param={{}} />);
    fireEvent.click(screen.getByRole("button", { name: "Cek lagi" }));
    act(() => { vi.advanceTimersByTime(700); });
    expect(screen.getByText("Lokasi aktif")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Izinkan kamera" }));
    expect(screen.getByText("Buka pengaturan HP, lalu izinkan kamera untuk WAM.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Ambil foto" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
