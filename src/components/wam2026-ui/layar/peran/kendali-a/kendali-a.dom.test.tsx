import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app",
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import type { ComponentType } from "react";
import { PenyediaDemo } from "../../../shell/Demo";
import { PenyediaToast } from "../../../ui/Toast";
import type { PropsLayar } from "../../tipe";
import { LAYAR_KENDALI_A } from "./registri";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

function tampil(Komponen: ComponentType<PropsLayar>) {
  return render(
    <PenyediaDemo>
      <PenyediaToast>
        <Komponen param={{}} />
      </PenyediaToast>
    </PenyediaDemo>,
  );
}

const entri = (frame: string) => LAYAR_KENDALI_A.find((e) => e.frame === frame)!.komponen;

const TEKS_KUNCI: Record<string, string[]> = {
  "74779": ["PANTAUAN SESI 1", "dari 60 peserta tersinkron", "Dibuka, sisa 18 menit", "Buka 1 jam", "Tim yang belum lengkap", "1 belum main · 1 menunggu sinkron"],
  "104988": ["Tutup Sesi 1 dan simpan poin?", "3 menunggu sinkron"],
  "74890": ["Sesi 1 · Spot Batu", "5 dari 5 slot", "Tingkat bonus · 64 keping", "Taman Rekreasi Selecta", "Angka bawaan, masih draf"],
  "75783": ["PENAMPILAN AKTIF · URUTAN 4 DARI 6", "41 dari 50", "Lengkap", "Sedang dinilai · 41 dari 50 penonton · BOD 2 dari 2", "Aktif setelah vote penampilan 6 ditutup."],
  "75917": ["1 dari 2", "Belum lengkap", "BOD 1 dari 2. Tunggu BOD sebelum menutup vote."],
  "76055": ["Semua 6 penampilan selesai dinilai. Total 288 suara masuk.", "Selesai · 48 dari 50 penonton · BOD 2 dari 2"],
  "75660": ["Penilaian BOD · bobot 60%", "Kelompok Paralayang", "Tugu 91", "Vokal dan harmoni", "Rata-rata nilaimu", "88"],
  "76166": ["Karaoke Battle WAM", "SEDANG DINILAI", "penonton sudah menilai", "BOD 2 dari 2 sudah menilai", "82%"],
  "76201": ["Semua 6 penampilan selesai dinilai", "288", "276 dari penonton · 12 dari BOD", "Pemenang dan poin diumumkan di Award Night Hari 3 pukul 18.00"],
  "109507": ["Kendali vote", "Dibuka · sisa 04:12", "38 dari 60 sudah memilih", "Buka kendali Karaoke"],
  "109587": ["Buka vote Foto terbaik?", "Semua peserta bisa memilih selama 10 menit. Kartu Vote muncul di Beranda dan Agenda."],
  "109658": ["Tutup vote Kostum terbaik?", "Sudah 38 dari 60 peserta memilih. Sesudah ditutup, pilihan tidak bisa dikirim atau diubah."],
  "109729": ["Vote Kostum terbaik ditutup. Hasil siap dibuka MC.", "Semua peserta · pilih satu orang · 38 dari 60 memilih"],
  "109810": ["Vote belum ditutup. Periksa sinyal, lalu coba lagi.", "Coba lagi"],
  "108811": ["Ide 2 dari 5 · vote dibuka", "Ide Kelompok Paralayang", "Bisa langsung dipakai", "Rata-rata penilaianmu", "85"],
  "109038": ["Vote WAM", "VOTE DIBUKA", "Kostum terbaik", "peserta sudah memilih", "Pilihan tetap rahasia", "63%"],
  "109073": ["HASIL VOTE", "57", "Nanda", "Juara 1 · Paralayang", "Vote ini tidak masuk klasemen WAM"],
};

describe("registri kendali-a", () => {
  it("17 entri, frame dan pola unik, semua frame punya teks kunci", () => {
    expect(LAYAR_KENDALI_A).toHaveLength(17);
    expect(new Set(LAYAR_KENDALI_A.map((e) => e.frame)).size).toBe(17);
    expect(new Set(LAYAR_KENDALI_A.map((e) => `${e.pola}|${e.peran.join()}`)).size).toBe(17);
    expect(Object.keys(TEKS_KUNCI).sort()).toEqual(LAYAR_KENDALI_A.map((e) => e.frame).sort());
  });

  for (const e of LAYAR_KENDALI_A) {
    it(`${e.frame} ${e.judul}: teks kunci tampil`, () => {
      tampil(e.komponen);
      for (const t of TEKS_KUNCI[e.frame]) expect(screen.getAllByText(t).length).toBeGreaterThan(0);
    });
  }
});

describe("interaksi kendali", () => {
  it("Guess the Spot: +15 menit, tutup lewat konfirmasi, buka Sesi 2", () => {
    tampil(entri("74779"));
    fireEvent.click(screen.getByRole("button", { name: "+15 menit" }));
    expect(screen.getByText("Dibuka, sisa 33 menit")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tutup dan simpan" }));
    const dialog = screen.getByRole("dialog", { name: "Tutup Sesi 1 dan simpan poin?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tutup dan simpan" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Ditutup, poin tersimpan")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Buka 1 jam" }));
    expect(screen.getByText("Dibuka, sisa 60 menit")).toBeTruthy();
  });

  it("Guess the Spot: Batal menutup sheet, Foto sesi berpindah sesi dan membuka sheet poin", () => {
    tampil(entri("104988"));
    fireEvent.click(screen.getByRole("button", { name: "Batal" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();
    tampil(entri("74890"));
    fireEvent.click(screen.getByRole("tab", { name: "Sesi 2" }));
    expect(screen.getByText("Sesi 2 · Spot Batu")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Poin dan target/ }));
    expect(screen.getByRole("dialog", { name: "Poin dan target" })).toBeTruthy();
  });

  it("Karaoke: tutup vote, buka penampilan berikutnya, sampai semua selesai lalu simpan", () => {
    tampil(entri("75783"));
    fireEvent.click(screen.getByRole("button", { name: "+30 detik" }));
    expect(screen.getByText("Vote dibuka · sisa 01:02")).toBeTruthy();
    const simpan = screen.getByRole("button", { name: "Tutup sesi dan simpan hasil ke Award Night" }) as HTMLButtonElement;
    expect(simpan.disabled).toBe(true);
    for (let i = 0; i < 3; i++) {
      fireEvent.click(screen.getByRole("button", { name: "Tutup vote kelompok ini" }));
      if (i < 2) fireEvent.click(screen.getByRole("button", { name: "Buka vote penampilan berikutnya" }));
    }
    expect(screen.getByText("Semua 6 penampilan selesai dinilai. Total 288 suara masuk.")).toBeTruthy();
    expect(simpan.disabled).toBe(false);
    fireEvent.click(simpan);
    expect(simpan.disabled).toBe(true);
  });

  it("Karaoke: BOD belum lengkap menahan tutup vote", () => {
    tampil(entri("75917"));
    fireEvent.click(screen.getByRole("button", { name: "Tutup vote kelompok ini" }));
    expect(screen.getByRole("button", { name: "Tutup vote kelompok ini" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Buka vote penampilan berikutnya" })).toBeNull();
  });

  it("Penilaian BOD Karaoke: ketuk cepat, slider keyboard, rata-rata berubah, kalibrasi dilipat", () => {
    tampil(entri("75660"));
    const slider = screen.getByRole("slider", { name: "Vokal dan harmoni" }) as HTMLInputElement;
    fireEvent.change(slider, { target: { value: "60" } });
    expect(slider.value).toBe("60");
    expect(screen.getByText("79")).toBeTruthy();
    fireEvent.click(within(screen.getByRole("group", { name: "Nilai cepat Aksi panggung dan energi" })).getByRole("button", { name: "100" }));
    expect(screen.getByText("82")).toBeTruthy();
    const lipat = screen.getByRole("button", { name: "Kalibrasi nilaimu sebelumnya" });
    fireEvent.click(lipat);
    expect(lipat.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Tugu 91")).toBeNull();
  });

  it("Vote: buka Foto terbaik lewat konfirmasi, tutup Kostum terbaik, gagal menutup lalu coba lagi", async () => {
    tampil(entri("109507"));
    fireEvent.click(screen.getByRole("button", { name: "Buka vote" }));
    const buka = screen.getByRole("dialog", { name: "Buka vote Foto terbaik?" });
    fireEvent.click(within(buka).getByRole("button", { name: "Buka vote" }));
    expect(screen.getByText("Dibuka · sisa 10:00")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Tutup vote" })[0]);
    const tutup = screen.getByRole("dialog", { name: "Tutup vote Kostum terbaik?" });
    fireEvent.click(within(tutup).getByRole("button", { name: "Tutup vote" }));
    expect(screen.getByText("Vote Kostum terbaik ditutup. Hasil siap dibuka MC.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Buka hasil di layar besar" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/tv/vote/hasil");
    cleanup();
    tampil(entri("109810"));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Coba lagi" })); });
    expect(screen.getByText("Vote Kostum terbaik ditutup. Hasil siap dibuka MC.")).toBeTruthy();
  });

  it("Penilaian BOD Vote: sheet cara penilaian dan rata-rata", () => {
    tampil(entri("108811"));
    fireEvent.click(screen.getByRole("button", { name: "Cara penilaian" }));
    expect(screen.getByRole("dialog", { name: "Cara penilaian" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(within(screen.getByRole("group", { name: "Nilai cepat Kebaruan" })).getByRole("button", { name: "70" }));
    expect(screen.getByText("76")).toBeTruthy();
  });
});
