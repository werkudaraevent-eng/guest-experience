import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/game/karaoke",
  useRouter: () => ({ back: vi.fn(), push }),
}));

import { PenyediaDemo } from "../../../shell/Demo";
import { Tema } from "../../../theme/Tema";
import { PenyediaToast } from "../../../ui";
import { KartuBerandaKaraoke } from "./KartuBerandaKaraoke";
import { KelompokmuTampil } from "./KelompokmuTampil";
import { PenilaianKaraokeCara, PenilaianKaraokeKosong, PenilaianKaraokeTerisi } from "./PenilaianKaraoke";
import { LAYAR_KARAOKE } from "./registri";
import { TerkirimKaraoke } from "./TerkirimKaraoke";
import { VoteDitutupKaraoke } from "./VoteDitutupKaraoke";
import { KartuBerandaVote } from "./vote/KartuBerandaVote";
import { PilihKostum, PilihKostumGagal } from "./vote/PilihSatuOrang";
import { SkalaFoto } from "./vote/SkalaFoto";
import { SliderIde } from "./vote/SliderIde";
import { TerkirimVote } from "./vote/TerkirimVote";
import { VoteBelumDibuka } from "./vote/VoteBelumDibuka";
import { VoteDitutup } from "./vote/VoteDitutup";

async function tampil(K: ComponentType) {
  await act(async () => {
    render(
      <Tema>
        <PenyediaDemo>
          <PenyediaToast>
            <K />
          </PenyediaToast>
        </PenyediaDemo>
      </Tema>,
    );
  });
}

afterEach(() => {
  cleanup();
  push.mockClear();
  sessionStorage.clear();
});

describe("registri Karaoke dan Vote", () => {
  it("satu entri per frame, pola unik, game/karaoke dan game/vote", () => {
    const frame = LAYAR_KARAOKE.map((e) => e.frame);
    expect(frame).toEqual(["75080", "75181", "75283", "75352", "75416", "75541", "109196", "109433", "108913", "109316", "109265", "109363", "108811"]);
    expect(new Set(LAYAR_KARAOKE.map((e) => e.pola)).size).toBe(LAYAR_KARAOKE.length);
    expect(LAYAR_KARAOKE.every((e) => e.pola.startsWith("game/karaoke") || e.pola.startsWith("game/vote"))).toBe(true);
    expect(LAYAR_KARAOKE.find((e) => e.frame === "108811")?.peran).toEqual(["peserta", "bod"]);
  });
});

describe("Karaoke Battle", () => {
  it("P02a kosong: tombol kirim nonaktif sampai tiga nilai terisi, lalu kirim ke Terkirim", async () => {
    await tampil(PenilaianKaraokeKosong);
    expect(screen.getByText("Kelompok Paralayang")).toBeTruthy();
    expect(screen.getByText("Sisa waktu 00:32 · 41 dari 50 penonton sudah menilai")).toBeTruthy();
    expect(screen.getAllByText("Belum dipilih, geser untuk menilai")).toHaveLength(3);
    expect(screen.getByText("Rata-rata muncul setelah ketiga kriteria terisi")).toBeTruthy();
    const kirim = screen.getByRole("button", { name: "Kirim penilaian" }) as HTMLButtonElement;
    expect(kirim.disabled).toBe(true);

    fireEvent.change(screen.getByRole("slider", { name: "Vokal dan harmoni" }), { target: { value: "82" } });
    fireEvent.click(screen.getByRole("button", { name: "Aksi panggung dan energi 85" }));
    expect(kirim.disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Kekompakan dan kreativitas 70" }));
    expect(kirim.disabled).toBe(false);
    expect(screen.getByText("Rata-rata penilaianmu")).toBeTruthy();
    expect(screen.getByText("79")).toBeTruthy();

    fireEvent.click(kirim);
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/game/karaoke/terkirim");
    expect(JSON.parse(sessionStorage.getItem("wam2026-ui-karaoke-nilai")!)).toEqual({ vokal: 82, aksi: 85, kekompakan: 70 });
  });

  it("P02a terisi: 82, 88, 85 dengan rata-rata 85", async () => {
    await tampil(PenilaianKaraokeTerisi);
    expect(screen.getByText("82")).toBeTruthy();
    expect(screen.getByText("88")).toBeTruthy();
    expect(screen.getByLabelText("Rata-rata penilaianmu 85")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kekompakan dan kreativitas 85" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("P02c: sheet Cara penilaian terbuka, Mengerti menutupnya, ikon info membuka lagi", async () => {
    await tampil(PenilaianKaraokeCara);
    const sheet = screen.getByRole("dialog", { name: "Cara penilaian" });
    expect(within(sheet).getByText("Tiga nilai 0 sampai 100")).toBeTruthy();
    expect(within(sheet).getByText("10% suara penonton terendah dan 10% tertinggi dibuang dulu, jadi nilai iseng tidak berpengaruh.")).toBeTruthy();
    expect(within(sheet).getByText("Nilai dirahasiakan")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Mengerti" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cara penilaian" }));
    expect(screen.getByRole("dialog", { name: "Cara penilaian" })).toBeTruthy();
  });

  it("P02b: kelompokmu sedang tampil, tanpa slider", async () => {
    await tampil(KelompokmuTampil);
    expect(screen.getByText("Kelompokmu sedang tampil")).toBeTruthy();
    expect(screen.getByText("Kamu tidak menilai kelompok sendiri")).toBeTruthy();
    expect(screen.getByText("Penampilan 4 dari 6 · sisa 00:32")).toBeTruthy();
    expect(screen.getByText("41")).toBeTruthy();
    expect(screen.queryByRole("slider")).toBeNull();
  });

  it("P03: terkirim rahasia, 42 suara, urutan tampil, Ubah penilaian ke terisi", async () => {
    await tampil(TerkirimKaraoke);
    expect(screen.getByText("Penilaianmu terkirim secara rahasia")).toBeTruthy();
    expect(screen.getByText("Untuk Kelompok Paralayang · 21.14")).toBeTruthy();
    expect(screen.getByText("42")).toBeTruthy();
    expect(screen.getByText("Sedang dinilai · kamu sudah menilai · 42 dari 50 suara")).toBeTruthy();
    expect(screen.getByText("Kelompokmu · tampil berikutnya")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ubah penilaian" }));
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/game/karaoke/terisi");
  });

  it("P03b: vote ditutup, suara masuk akhir 48", async () => {
    await tampil(VoteDitutupKaraoke);
    expect(screen.getByText("Vote untuk Kelompok Paralayang sudah ditutup. Penilaianmu terkunci.")).toBeTruthy();
    expect(screen.getByText("SUARA MASUK AKHIR")).toBeTruthy();
    expect(screen.getByText("48")).toBeTruthy();
    expect(screen.getByText("Kelompokmu · bersiap tampil")).toBeTruthy();
  });

  it("kartu Beranda Karaoke menuju penilaian", async () => {
    await tampil(KartuBerandaKaraoke);
    expect(screen.getByText("Penampilan 4 dari 6 · Kelompok Paralayang")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Beri penilaian" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/game/karaoke");
  });
});

describe("Vote", () => {
  it("P03: pilih satu orang, Yoga tidak bisa dipilih, kirim menyimpan pilihan", async () => {
    await tampil(PilihKostum);
    expect(screen.getByText("Pilih satu peserta. Pilihanmu rahasia dan bisa diubah selama vote dibuka.")).toBeTruthy();
    expect(screen.getByText("Kamu · tidak bisa memilih diri sendiri")).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    expect(screen.getByRole("radio", { name: /Nanda/ }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: /Dimas/ }));
    expect(screen.getByRole("radio", { name: /Dimas/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: /Nanda/ }).getAttribute("aria-checked")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Kirim pilihan" }));
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/game/vote/terkirim");
    expect(sessionStorage.getItem("wam2026-ui-vote-kostum")).toBe("dimas");
  });

  it("P09: gagal kirim, Kirim lagi mengirim ulang", async () => {
    await tampil(PilihKostumGagal);
    expect(screen.getByRole("alert").textContent).toContain("Pilihan belum terkirim. Periksa sinyal, lalu kirim lagi.");
    fireEvent.click(screen.getByRole("button", { name: "Kirim lagi" }));
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/game/vote/terkirim");
  });

  it("P06: terkirim rahasia dengan nama pilihan dan 39 suara masuk", async () => {
    sessionStorage.setItem("wam2026-ui-vote-kostum", "raka");
    await tampil(TerkirimVote);
    expect(screen.getByText("Pilihanmu terkirim secara rahasia")).toBeTruthy();
    expect(screen.getByText("Kamu memilih Raka · 21.14")).toBeTruthy();
    expect(screen.getByText("39")).toBeTruthy();
    expect(screen.getByText("dari 60 peserta sudah memilih")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ubah pilihan" }));
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/game/vote");
  });

  it("P07 ditutup dan P08 belum dibuka", async () => {
    await tampil(VoteDitutup);
    expect(screen.getByText("Vote sudah ditutup")).toBeTruthy();
    expect(screen.getByText("57 dari 60 peserta memilih. Pilihanmu tetap rahasia.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Kembali ke Agenda" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/agenda");
    cleanup();
    await tampil(VoteBelumDibuka);
    expect(screen.getByText("Vote belum dibuka")).toBeTruthy();
    expect(screen.getByText("Skala 1 sampai 5 untuk tiap foto")).toBeTruthy();
    expect(screen.getByText("Foto kelompokmu tidak ikut dinilai")).toBeTruthy();
  });

  it("P04: skala 1 sampai 5, menilai foto kedua menaikkan hitungan", async () => {
    await tampil(SkalaFoto);
    expect(screen.getByText("Nilaimu 4 dari 5")).toBeTruthy();
    expect(screen.getByText("Belum dinilai")).toBeTruthy();
    expect(screen.getByText("Sudah menilai 1 dari 5 foto")).toBeTruthy();
    const cangar = screen.getByRole("radiogroup", { name: "Nilai Foto Kelompok Cangar" });
    fireEvent.click(within(cangar).getByRole("radio", { name: "3 dari 5" }));
    expect(screen.getByText("Nilaimu 3 dari 5")).toBeTruthy();
    expect(screen.getByText("Sudah menilai 2 dari 5 foto")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kirim nilai" }));
    expect(screen.getByText("Nilaimu terkirim secara rahasia")).toBeTruthy();
  });

  it("P05: slider Ide terbaik, rata-rata 85, geser mengubah rata-rata", async () => {
    await tampil(SliderIde);
    expect(screen.getByText("Ide Kelompok Paralayang")).toBeTruthy();
    expect(screen.getByText("Sisa waktu 01:20 · BOD 1 dari 2 sudah menilai")).toBeTruthy();
    expect(screen.getByLabelText("Rata-rata penilaianmu 85")).toBeTruthy();
    fireEvent.change(screen.getByRole("slider", { name: "Kebaruan" }), { target: { value: "100" } });
    expect(screen.getByLabelText("Rata-rata penilaianmu 91")).toBeTruthy();
  });

  it("kartu Beranda Vote menuju pilih", async () => {
    await tampil(KartuBerandaVote);
    expect(screen.getByText("38 dari 60 peserta sudah memilih")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Pilih sekarang" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/game/vote");
  });
});
