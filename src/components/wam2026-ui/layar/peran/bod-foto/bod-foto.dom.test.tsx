import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const jalur = "/dev-preview/wam2026-ui/app";
vi.mock("next/navigation", () => ({
  usePathname: () => jalur,
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import { PenyediaDemo } from "../../../shell/Demo";
import { PenyediaToast } from "../../../ui/Toast";
import type { EntriLayar } from "../../tipe";
import { LAYAR_BOD_FOTO } from "./registri";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.useRealTimers();
});

const param = (e: EntriLayar): Record<string, string> => (e.pola.includes(":id") ? { id: "sari" } : {});

async function tampil(e: EntriLayar) {
  const K = e.komponen;
  await act(async () => {
    render(
      <PenyediaDemo peranAwal={e.peran[0]}>
        <PenyediaToast>
          <K param={param(e)} />
        </PenyediaToast>
      </PenyediaDemo>,
    );
  });
}
const cari = (frame: string, peran: string) => LAYAR_BOD_FOTO.find((e) => e.frame === frame && e.peran.includes(peran as never))!;

/** Teks kunci per frame, persis desain (angka klasemen ikut KLASEMEN_FINAL). */
const TEKS: Record<string, string[]> = {
  "84616": ["Pak Surya", "Data BOD", "Buka Data BOD", "Klasemen langsung", "3.920", "3.774", "3.704", "Lihat klasemen lengkap"],
  "84724": ["Hanya untuk BOD", "SKOR DAN KEHADIRAN", "Kuesioner peserta", "7.740 kg CO₂e · sementara", "Data pribadi di sini hanya untuk BOD."],
  "85653": ["Data BOD"],
  "85709": ["Offline. Data terakhir 15.10. Skor dan kehadiran belum diperbarui."],
  "84837": ["Karaoke Battle", "STATUS GAME", "Night Bingo", "Wahana Jatim Park 1", "982"],
  "84981": ["Pemaparan departemen", "58 dari 60 hadir", "BELUM TERCATAT", "Raka", "Laras"],
  "85060": ["57 dari 60 mengisi", "Kamu paling suka ngapain di luar kerjaan?", "Musik", "Lihat jawaban per orang"],
  "85821": ["Belum ada jawaban"],
  "85158": ["ISTJ", "Paralayang", "E 5 · I 5"],
  "85313": ["Kelompok Paralayang", "10 orang · 5 pimpinan", "Rani", "ENFP"],
  "85453": ["Sari", "Ada Lovelace", "Kamar 214", "JAWABAN KUESIONER", "ISFJ"],
  "85549": ["7.740", "kg CO₂e", "Kamar", "5.650 kg · 73%", "1.410 kg"],
  "55872": ["Halo, Rizky", "Lensa Kota", "Album tujuan", "Tarik foto atau folder ke sini", "Pilih foto", "Pilih folder"],
  "55913": ["Pilih album", "Sesi, seluruh hari, atau Umum."],
  "55987": ["Sedang mengirim", "38 lagi", "12 dari 50", "IMG_2041.jpg", "Mengirim 45%", "Dan 34 foto lain di antrean."],
  "56061": ["Selesai dikirim", "48 dari 50", "Bersihkan yang selesai"],
  "56117": ["Ada yang gagal", "Gagal · Foto lebih dari 60 MB", "Coba lagi semua yang gagal (3)"],
  "56179": ["Fotomu yang sudah terkirim", "48 foto", "Umum (12)", "Opening dan introduction (36)", "Muat lagi"],
  "56225": ["Ukuran unduhan 2560 × 1707 px."],
  "56287": ["Hapus foto ini?"],
  "56345": ["Fotomu yang sudah terkirim"],
  "56376": ["Daftar belum termuat. Periksa sambunganmu, lalu coba lagi. Pengiriman tetap berjalan.", "30 dari 50", "Mengirim 80%"],
  "56418": ["Tautan tidak berlaku"],
  "58955": ["Sedang mengirim", "Fotomu yang sudah terkirim", "Tutup layar"],
};

describe("registri bod-foto", () => {
  it("pola + peran unik, semua frame punya teks uji", () => {
    const kunci = LAYAR_BOD_FOTO.map((e) => `${e.pola}|${e.peran.join(",")}`);
    expect(new Set(kunci).size).toBe(kunci.length);
    expect(LAYAR_BOD_FOTO.map((e) => e.frame).sort()).toEqual(Object.keys(TEKS).sort());
  });

  for (const e of LAYAR_BOD_FOTO) {
    it(`${e.frame} ${e.judul} tampil tanpa galat`, async () => {
      const galat = vi.spyOn(console, "error").mockImplementation(() => {});
      await tampil(e);
      for (const t of TEKS[e.frame]) expect(screen.getAllByText(t, { exact: true }).length).toBeGreaterThan(0);
      // Label berspasi ganda di desain: dicek lewat textContent agar spasi tidak dinormalkan.
      if (e.frame === "85158") expect(document.body.textContent).toContain("SEMUA PESERTA  ·  60 ORANG");
      const pesan = galat.mock.calls.map((c) => String(c[0])).filter((m) => !m.includes("act("));
      galat.mockRestore();
      expect(pesan).toEqual([]);
    });
  }
});

describe("interaksi BOD", () => {
  it("Skor per game: tab Spot mengurutkan ulang dan mengganti judul", async () => {
    await tampil(cari("84837", "bod"));
    fireEvent.click(screen.getByRole("tab", { name: "Spot" }));
    expect(screen.getByRole("tab", { name: "Spot" }).getAttribute("aria-selected")).toBe("true");
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByText("Guess the Spot")).toBeTruthy();
    expect(within(panel).getByText("895")).toBeTruthy();
    expect(within(panel).getByText("2 HP belum sinkron")).toBeTruthy();
  });

  it("Profil: pemilih kelompok membuka sheet dan mengganti daftar; cari nama menyaring", async () => {
    await tampil(cari("85313", "bod"));
    fireEvent.click(screen.getByRole("button", { name: /Kelompok Paralayang/ }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /Kelompok Tugu/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Kelompok Tugu")).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox", { name: "Cari nama" }), { target: { value: "sari" } });
    expect(screen.getByRole("list", { name: "Hasil cari" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Sari/ }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/bod/profil/sari");
  });

  it("Data BOD: menu menaut ke rute BOD", async () => {
    await tampil(cari("84724", "bod"));
    expect(screen.getByRole("link", { name: /Klasemen langsung/ }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/bod/klasemen");
    expect(screen.getByRole("link", { name: /Jejak karbon acara/ }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/bod/jejak-karbon");
  });
});

describe("interaksi portal fotografer", () => {
  it("Ganti album membuka sheet, memilih album menutup sheet dan mengganti album tujuan", async () => {
    await tampil(cari("55872", "fotografer"));
    fireEvent.click(screen.getByRole("button", { name: /Album tujuan: Umum/ }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /^Opening dan introduction/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: /Album tujuan: Opening dan introduction/ })).toBeTruthy();
  });

  it("memilih foto memulai simulasi kirim lalu selesai dengan toast", async () => {
    vi.useFakeTimers();
    await tampil(cari("55872", "fotografer"));
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const berkas = new File(["x"], "IMG_1.jpg", { type: "image/jpeg" });
    await act(async () => {
      fireEvent.change(input, { target: { files: [berkas] } });
    });
    expect(screen.getByText("Sedang mengirim")).toBeTruthy();
    await act(async () => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByText("Selesai dikirim")).toBeTruthy();
    expect(screen.getByText("48 foto masuk antrean, 2 dilewati karena sudah terkirim.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Bersihkan yang selesai" }));
    expect(screen.getByText("Tarik foto atau folder ke sini")).toBeTruthy();
  });

  it("Ada yang gagal: hapus satu dari daftar, lalu coba lagi semua menuntaskan", async () => {
    await tampil(cari("56117", "fotografer"));
    fireEvent.click(screen.getByRole("button", { name: "Hapus IMG_2098.heic dari daftar" }));
    expect(screen.queryByText("IMG_2098.heic")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi semua yang gagal (2)" }));
    expect(screen.getByText("Selesai dikirim")).toBeTruthy();
    expect(screen.getByText("47 dari 47")).toBeTruthy();
  });

  it("Fotomu: buka foto, Hapus foto, konfirmasi menghapus dan mengurangi jumlah", async () => {
    await tampil(cari("56179", "fotografer"));
    expect(screen.getAllByRole("button", { name: /^Buka foto/ })).toHaveLength(9);
    fireEvent.click(screen.getByRole("button", { name: "Muat lagi" }));
    expect(screen.getAllByRole("button", { name: /^Buka foto/ })).toHaveLength(18);
    fireEvent.click(screen.getByRole("button", { name: "Umum (12)" }));
    expect(screen.getAllByRole("button", { name: /^Buka foto Umum/ })).toHaveLength(9);
    fireEvent.click(screen.getAllByRole("button", { name: /^Buka foto/ })[0]);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus foto" }));
    const konfirmasi = screen.getByRole("dialog");
    expect(within(konfirmasi).getByText("Hapus foto ini?")).toBeTruthy();
    fireEvent.click(within(konfirmasi).getByRole("button", { name: "Hapus foto" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("47 foto")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Umum (11)" })).toBeTruthy();
  });

  it("Hapus foto (56287) dibuka langsung: Batal menutup tanpa menghapus", async () => {
    await tampil(cari("56287", "fotografer"));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Batal" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("48 foto")).toBeTruthy();
  });
});
