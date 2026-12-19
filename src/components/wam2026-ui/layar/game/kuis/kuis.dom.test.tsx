import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
const back = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/game/kuis",
  useRouter: () => ({ push, back }),
}));

import { PenyediaDemo } from "../../../shell/Demo";
import { Tema } from "../../../theme/Tema";
import { PenyediaToast } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { AkhirKuis } from "./Akhir";
import { AturanMainKuis } from "./AturanMain";
import { HasilSoalKuis, KUNCI_ALUR } from "./HasilSoal";
import { LobiKuis } from "./Lobi";
import { PapanSkorKuis } from "./PapanSkor";
import { PertanyaanKuis } from "./Pertanyaan";
import { LAYAR_KUIS } from "./registri";
import { TerjawabKuis } from "./Terjawab";
import { TerputusKuis } from "./Terputus";

const DASAR = "/dev-preview/wam2026-ui/app/game/kuis";

function pasang(K: ComponentType<PropsLayar>, param: Record<string, string> = {}) {
  return render(
    <Tema>
      <PenyediaDemo>
        <PenyediaToast>
          <K param={param} />
        </PenyediaToast>
      </PenyediaDemo>
    </Tema>,
  );
}

afterEach(() => {
  cleanup();
  push.mockClear();
  vi.useRealTimers();
  sessionStorage.clear();
});

describe("registri Kuis", () => {
  it("delapan frame peserta, satu entri per frame, pola unik", () => {
    expect(LAYAR_KUIS.map((e) => e.frame)).toEqual(["16449", "16653", "16502", "16552", "16598", "16644", "16826", "16648"]);
    expect(new Set(LAYAR_KUIS.map((e) => e.pola)).size).toBe(LAYAR_KUIS.length);
    expect(LAYAR_KUIS.every((e) => e.tab === null && e.peran.includes("peserta"))).toBe(true);
  });
});

describe("layar Kuis", () => {
  it("Aturan main: enam butir dan Oke, siap ke Lobi", () => {
    pasang(AturanMainKuis);
    expect(screen.getByText("KUIS LIVE")).toBeTruthy();
    expect(screen.getByText("Jawab di HP, baca soal di layar besar.")).toBeTruthy();
    for (const j of ["Satu kelompok, satu skor", "18 soal, satu sesi", "Jawaban benar", "Salah atau tidak menjawab", "Jawaban terkunci", "Juara dan hadiah"]) {
      expect(screen.getByText(j)).toBeTruthy();
    }
    expect(screen.getByText("3 kelompok dengan skor tim tertinggi menjadi juara. Hadiah diumumkan saat Award Night.")).toBeTruthy();
    expect(screen.queryByText(/DRAF/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Oke, siap" }));
    expect(push).toHaveBeenCalledWith(DASAR);
  });

  it("Lobi: teks desain, lalu soal terbuka sendiri", () => {
    vi.useFakeTimers();
    pasang(LobiKuis);
    expect(screen.getByText("53 dari 60 anggota")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 1, name: "Lobi" })).toBeTruthy();
    expect(screen.getByText("Menunggu MC memulai kuis")).toBeTruthy();
    expect(screen.getByText("Paralayang")).toBeTruthy();
    expect(screen.getByText("7 dari 10 anggota sudah masuk. Skor tim adalah jumlah skor semua anggota.")).toBeTruthy();
    expect(screen.getByText("300 sampai 500 poin. Makin cepat dijawab, makin besar.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Aturan main Kuis" }).getAttribute("href")).toBe(`${DASAR}/aturan-main`);
    act(() => { vi.advanceTimersByTime(6000); });
    expect(push).toHaveBeenCalledWith(`${DASAR}/soal`);
  });

  it("Pertanyaan: hitung mundur menurunkan nilai, pilih jawaban mengunci nilai saat itu", () => {
    vi.useFakeTimers();
    pasang(PertanyaanKuis);
    expect(screen.getByText("SOAL 7 DARI 18")).toBeTruthy();
    expect(screen.getByText("Sedang")).toBeTruthy();
    expect(screen.getByText("440")).toBeTruthy();
    expect(screen.getByText("14 detik lagi · turun sampai 300")).toBeTruthy();
    expect(screen.getByText("1.960")).toBeTruthy();
    expect(screen.getByText("17.320")).toBeTruthy();
    act(() => { vi.advanceTimersByTime(300); });
    expect(screen.getByText("437")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Batu/ }));
    expect(push).toHaveBeenCalledWith(`${DASAR}/terjawab/a-437`);
  });

  it("Pertanyaan: waktu habis tanpa jawaban ke Hasil tidak menjawab", () => {
    vi.useFakeTimers();
    pasang(PertanyaanKuis);
    act(() => { vi.advanceTimersByTime(14_100); });
    expect(push).toHaveBeenCalledWith(`${DASAR}/hasil/kosong`);
  });

  it("Terjawab: pilihan terkunci, lalu Hasil soal", () => {
    vi.useFakeTimers();
    pasang(TerjawabKuis, { kunci: "a-437" });
    expect(screen.getByText("Pilihanmu A · terkunci 437. Timmu: 7 dari 10 sudah menjawab.")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Terkunci" })).toBeTruthy();
    expect(screen.queryAllByRole("button", { name: /Batu|Malang/ })).toHaveLength(0);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(push).toHaveBeenCalledWith(`${DASAR}/hasil/a-437`);
  });

  it("Hasil soal: angka desain, sebaran, lalu papan skor", () => {
    vi.useFakeTimers();
    pasang(HasilSoalKuis, { kunci: "a-437" });
    expect(screen.getByText("Hasil")).toBeTruthy();
    expect(screen.getByText("Benar, Batu")).toBeTruthy();
    expect(screen.getByText("+437")).toBeTruthy();
    expect(screen.getByText("Timmu menambah 3.410 dari soal ini. Sebaran jawaban ada di bawah.")).toBeTruthy();
    expect(screen.getByText("2.397")).toBeTruthy();
    expect(screen.getByText("20.730")).toBeTruthy();
    for (const p of ["74%", "16%", "7%", "3%"]) expect(screen.getByText(p)).toBeTruthy();
    act(() => { vi.advanceTimersByTime(6000); });
    expect(sessionStorage.getItem(KUNCI_ALUR)).toBe("1");
    expect(push).toHaveBeenCalledWith(`${DASAR}/papan-skor`);
  });

  it("Papan skor: urutan setelah soal 7, dari alur berlanjut ke Akhir", () => {
    vi.useFakeTimers();
    sessionStorage.setItem(KUNCI_ALUR, "1");
    pasang(PapanSkorKuis);
    expect(screen.getByText("Skor tim 20.730")).toBeTruthy();
    expect(screen.getByText("Paralayang di peringkat 5 setelah soal 7 dari 18")).toBeTruthy();
    expect(screen.getByText("SETELAH SOAL 7 DARI 18")).toBeTruthy();
    const baris = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(baris[0]).toBe("1Coban Rondo · 10 anggota23.940");
    expect(baris[4]).toBe("5Paralayang · 10 anggota20.730");
    expect(baris[5]).toBe("6Cangar · 10 anggota18.470");
    act(() => { vi.advanceTimersByTime(6000); });
    expect(push).toHaveBeenCalledWith(`${DASAR}/akhir`);
  });

  it("Papan skor dari indeks tidak berpindah sendiri", () => {
    vi.useFakeTimers();
    pasang(PapanSkorKuis);
    act(() => { vi.advanceTimersByTime(10_000); });
    expect(push).not.toHaveBeenCalled();
  });

  it("Terputus: banner offline, lalu menyambung ke Hasil", () => {
    vi.useFakeTimers();
    pasang(TerputusKuis);
    expect(screen.getByText("Koneksi terputus. Mencoba lagi.")).toBeTruthy();
    expect(screen.getByText("Menyambung kembali sebelum soal berikutnya.")).toBeTruthy();
    expect(screen.getByText("440")).toBeTruthy();
    act(() => { vi.advanceTimersByTime(5000); });
    expect(push).toHaveBeenCalledWith(`${DASAR}/hasil/a-437`);
  });

  it("Akhir: podium, sumbangan, tombol papan skor", () => {
    pasang(AkhirKuis);
    expect(screen.getByText("Skor tim 53.260")).toBeTruthy();
    expect(screen.getByText("SHAPING TOMORROW · KUIS SELESAI")).toBeTruthy();
    expect(screen.getByText("Paralayang di peringkat 4 dari 6 kelompok")).toBeTruthy();
    expect(screen.getByText("57.420")).toBeTruthy();
    expect(screen.getByText("56.180")).toBeTruthy();
    expect(screen.getByText("55.040")).toBeTruthy();
    expect(screen.getByText("Sumbanganmu 5.980 poin")).toBeTruthy();
    expect(screen.getByText("Benar 15 dari 18 soal. Skor tim 53.260 adalah jumlah skor semua anggota.")).toBeTruthy();
    expect(screen.getByText("Juara: Jodipan, Kayutangan, Tugu")).toBeTruthy();
    expect(screen.getByText("Hadiah diumumkan saat Award Night.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Lihat papan skor lengkap" }).getAttribute("href")).toBe(`${DASAR}/papan-skor`);
  });
});
