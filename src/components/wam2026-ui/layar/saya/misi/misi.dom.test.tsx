import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/saya/misi",
  useRouter: () => ({ back: vi.fn(), push }),
}));

import { PenyediaDemo } from "../../../shell/Demo";
import { PenyediaToast } from "../../../ui";
import { cocokPola } from "../../tipe";
import { AturanMain } from "./AturanMain";
import { DaftarMisi } from "./DaftarMisi";
import { DariFoto } from "./DariFoto";
import { DetailMisi } from "./DetailMisi";
import { Kamera } from "./Kamera";
import { KeadaanLayar, type JenisKeadaan } from "./KeadaanLayar";
import { Periksa } from "./Periksa";
import { ProgresKelompok } from "./ProgresKelompok";
import { TandaiAnggota } from "./TandaiAnggota";
import { catatKiriman, kosongkanAlur } from "./alur";
import { LAYAR_MISI } from "./registri";

const Bungkus = ({ children }: { children: ReactNode }) => (
  <PenyediaDemo peranAwal="peserta"><PenyediaToast>{children}</PenyediaToast></PenyediaDemo>
);
async function tampil(isi: ReactNode) {
  const galat = vi.spyOn(console, "error");
  await act(async () => { render(<Bungkus>{isi}</Bungkus>); });
  expect(galat).not.toHaveBeenCalled();
  galat.mockRestore();
}
const ada = (t: string) => expect(screen.getByText(t)).toBeTruthy();

afterEach(() => {
  cleanup();
  push.mockClear();
  kosongkanAlur();
  sessionStorage.clear();
});

describe("daftar misi", () => {
  it("kelompok [23111]: header, seksi, poin per seksi, kontribusi, filter", async () => {
    await tampil(<DaftarMisi param={{}} />);
    ada("320");
    ada("4 dari 13 selesai");
    ada("Halo, Paralayang. Ayo kumpulkan poin bareng.");
    ada("BELUM DIKERJAKAN · 7");
    ada("+400 poin masih tersedia");
    ada("MENUNGGU DICEK · 2");
    ada("+80 poin sedang dicek");
    ada("BERHASIL · 4");
    ada("+320 poin sudah masuk");
    ada("Ditolak, boleh kirim ulang · dikirim Sari");
    ada("Menunggu dicek panitia · dikirim Dimas");
    expect(screen.getAllByText("Berhasil · dikirim Rani").length).toBe(2);
    expect(screen.getAllByText("Dibuka Kam, 7 Jan, 12.30").length).toBe(3);
    expect(screen.getAllByText("Tag semua anggota").length).toBe(2);
    ada("Kamu ikut mengirim 2 dari 4 misi yang berhasil. Poinnya milik Paralayang.");
    ada("Foto kelompok lengkap dan Teman sekamar.");
    ada("+90 poin");
    ada("Belum 9");
    fireEvent.click(screen.getByRole("button", { name: "Berhasil 4" }));
    expect(screen.queryByText("BELUM DIKERJAKAN · 7")).toBeNull();
    ada("BERHASIL · 4");
  });

  it("kartu misi yang bisa dikerjakan membuka detail; terkunci dan berhasil tidak", async () => {
    await tampil(<DaftarMisi param={{}} />);
    expect(screen.getByText("Tiga kelompok, satu foto").closest("a")?.getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/saya/misi/tiga-kelompok");
    expect(screen.getByText("Jajan khas Batu").closest("a")).toBeNull();
    expect(screen.getByText("Foto bareng BOD").closest("a")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Mandiri" }));
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/saya/misi/mandiri");
  });

  it("mandiri [119802]: poin pribadi", async () => {
    await tampil(<DaftarMisi param={{}} tab="mandiri" />);
    ada("Poin pribadi");
    ada("Halo, Rani. Misi ini kamu kerjakan sendiri.");
    ada("90");
    ada("dari 2 misi mandiri yang berhasil");
    ada("BELUM DIKERJAKAN · 4");
    ada("+240 poin masih tersedia");
    ada("+90 poin sudah masuk");
    expect(screen.getAllByText("Berhasil").length).toBe(2);
    ada("POIN PRIBADI");
    expect(screen.queryByText("Paralayang")).toBeNull();
  });

  it("keadaan: tanpa kiriman, filter tanpa isi, offline, baru pindah", async () => {
    await tampil(<DaftarMisi param={{}} keadaan="tanpa-kiriman" />);
    ada("Belum ada poin");
    ada("0 dari 13 misi berhasil · +800 poin masih tersedia");
    ada("BELUM DIKERJAKAN · 13");
    ada("Belum ada kiriman dari Paralayang. Anggota mana pun boleh mengirim foto untuk kelompok.");
    ada("Belum ada yang berhasil");
    ada("Coba mulai dari foto bareng teman sekamar.");
    cleanup();
    await tampil(<DaftarMisi param={{}} keadaan="filter-kosong" />);
    ada("Belum 13");
    ada("Belum ada misi di bagian ini.");
    expect(screen.queryByText("BELUM DIKERJAKAN · 13")).toBeNull();
    cleanup();
    await tampil(<DaftarMisi param={{}} keadaan="offline" />);
    ada("Offline. Poin terakhir 08.20. Kirim foto butuh internet.");
    expect(screen.getByText("Tiga kelompok, satu foto").closest("a")).toBeNull();
    cleanup();
    await tampil(<DaftarMisi param={{}} keadaan="baru-pindah" />);
    ada("460");
    ada("430 dari misi kelompok · 30 tambahan panitia");
    ada("Halo, Coban Rondo. Ayo kumpulkan poin bareng.");
    ada("Kelompok 6 · 10 orang");
    ada("+5");
    fireEvent.click(screen.getByRole("button", { name: "Mengerti" }));
    expect(screen.queryByText(/Kamu pindah dari Paralayang/)).toBeNull();
  });

  it("kiriman di sesi ini mengubah misi belum jadi menunggu dari Rani", async () => {
    catatKiriman("terima-kasih-panitia", "10.05");
    await tampil(<DaftarMisi param={{}} />);
    ada("Menunggu dicek panitia · dikirim Rani");
    ada("MENUNGGU DICEK · 3");
  });
});

describe("detail misi", () => {
  it("ditolak [24425]", async () => {
    await tampil(<DetailMisi param={{ id: "tiga-kelompok" }} />);
    ada("Fotonya belum pas · dikirim Sari");
    ada("Kata panitia: Rekan dari kelompok lain belum terlihat jelas. Coba ambil lagi di tempat yang lebih terang. Tenang, kelompokmu masih punya 2 kesempatan kirim.");
    ada("Tandai 2 rekan dari kelompok lain");
    ada("Percobaan kelompok 1 dari 3");
    expect(screen.getByRole("link", { name: "Kirim ulang" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/saya/misi/tiga-kelompok/kamera");
  });

  it("dikirim anggota lain [24630] dan belum dikirim [24350]", async () => {
    await tampil(<DetailMisi param={{}} idMisi="sate-pertama" />);
    ada("Dimas mengirim foto ini untuk Paralayang pukul 19.41. Kelompok tidak perlu mengirim lagi.");
    expect((screen.getByRole("button", { name: "Menunggu dicek panitia" }) as HTMLButtonElement).disabled).toBe(true);
    ada("Percobaan kelompok 1 dari 2");
    cleanup();
    await tampil(<DetailMisi param={{}} idMisi="foto-kelompok-lengkap" paksaBelum />);
    ada("MISI KELOMPOK · PARALAYANG");
    ada("Tag semua anggota");
    ada("Tandai semua anggota");
    ada("Tandai semua teman sekelompok. Semua harus tampak di foto.");
    ada("Belum ada kiriman · Percobaan kelompok 0 dari 3");
    ada("Ambil foto untuk Paralayang");
  });
});

describe("alur kirim bukti", () => {
  it("kamera [24504] dengan sheet kenyamanan [34578], rana ke tandai", async () => {
    await tampil(<Kamera param={{ id: "foto-kelompok-lengkap" }} />);
    ada("Kamera langsung · tanpa galeri");
    ada("Soal foto dan kenyamanan");
    ada("Tag secukupnya");
    fireEvent.click(screen.getByRole("button", { name: "Oke, siap" }));
    expect(screen.queryByText("Soal foto dan kenyamanan")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ambil foto" }));
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/saya/misi/foto-kelompok-lengkap/tandai");
  });

  it("tandai kelompok penuh [24709]: 8 dari 9, lalu lengkap dan lanjut", async () => {
    await tampil(<TandaiAnggota param={{ id: "foto-kelompok-lengkap" }} />);
    ada("TAG SEMUA ANGGOTA");
    ada("8 dari 9 dipilih");
    const lanjut = screen.getByRole("button", { name: "Lanjut ke ringkasan" }) as HTMLButtonElement;
    expect(lanjut.disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "Raka, Event" }));
    ada("9 dari 9 dipilih");
    expect(lanjut.disabled).toBe(false);
    fireEvent.click(lanjut);
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/saya/misi/foto-kelompok-lengkap/periksa");
  });

  it("tandai dua teman [34514] dan kelompok lain [24780]", async () => {
    await tampil(<TandaiAnggota param={{}} idMisi="sate-pertama" />);
    ada("1 dari 2 dipilih");
    ada("Tandai 1 teman lagi untuk lanjut.");
    cleanup();
    await tampil(<TandaiAnggota param={{}} idMisi="tiga-kelompok" />);
    ada("Tandai dua rekan dari kelompok lain");
    ada("Ayu dan Citra sama-sama dari Jodipan. Pilih dua orang dari kelompok yang berbeda.");
    ada("Ganti salah satu supaya kelompoknya berbeda.");
    fireEvent.click(screen.getByRole("button", { name: "Ganti" }));
    ada("1 dari 2 dipilih");
    fireEvent.click(screen.getByRole("checkbox", { name: "Wira, Coban Rondo" }));
    expect((screen.getByRole("button", { name: "Lanjut ke ringkasan" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("periksa [24522] lalu kirim ke Foto terkirim", async () => {
    await tampil(<Periksa param={{ id: "foto-kelompok-lengkap" }} />);
    ada("LANGKAH 3 DARI 3");
    ada("TERPENUHI · 2");
    ada("9 dari 9 teman ditandai.");
    ada("Gaya kompak yang menggambarkan nama kelompok");
    fireEvent.click(screen.getByRole("button", { name: /Kirim untuk Paralayang/ }));
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/saya/misi/terkirim");
  });
});

describe("layar misi lain", () => {
  it("progres [23434], aturan main [24576], dari fotomu [23379]", async () => {
    await tampil(<ProgresKelompok param={{}} />);
    ada("4 dari 13 selesai · misi mandirimu 90");
    ada("Peringkat dibuka di Award Night");
    ada("Total poin kelompok");
    ada("SOAL POIN DAN PERINGKAT · 3");
    expect(screen.queryByText("Tambahan dari panitia")).toBeNull();
    cleanup();
    await tampil(<AturanMain param={{}} />);
    ada("CARA MAIN · 4");
    ada("SOAL FOTO DAN KENYAMANAN · 4");
    ada("Poin sama, peringkat sama");
    expect(screen.queryByText(/DRAF/)).toBeNull();
    cleanup();
    await tampil(<DariFoto param={{}} />);
    ada("Fotomu 08.12 mungkin cocok. +90 poin untuk Paralayang.");
    ada("Foto Nanda cocok, tetapi misi ini sudah diajukan Dimas.");
    fireEvent.click(screen.getByRole("button", { name: "Ajukan" }));
    expect(screen.getAllByText("Diajukan").length).toBe(2);
  });

  it.each<[JenisKeadaan, string, string]>([
    ["tanpa-kelompok", "Kamu belum masuk kelompok", "Hubungi panitia"],
    ["kerja-bagus", "Kerja bagus", "Oke, siap"],
    ["berhasil", "Misi berhasil", "+90 poin masuk ke Paralayang."],
    ["terkirim", "Foto terkirim", "Kembali ke daftar misi"],
    ["peringkat", "Peringkat belum dibuka", "Peringkat Misi dibuka bersama Klasemen WAM di Award Night, Hari 3 pukul 18.00."],
    ["galat", "Misi belum bisa dimuat", "Coba lagi"],
    ["sinyal-lemah", "Sinyal sedang lemah", "Misi tampil lagi begitu HP tersambung."],
    ["belum-dibuka", "Misi belum dibuka", "Misi akan muncul di sini begitu panitia membukanya."],
  ])("keadaan %s", async (jenis, judul, kunci) => {
    await tampil(<KeadaanLayar param={{}} jenis={jenis} />);
    ada(judul);
    ada(kunci);
  });
});

describe("registri misi", () => {
  it("tiap entri punya frame, contoh untuk pola berparam, dan literal mendahului param", () => {
    LAYAR_MISI.forEach((e, i) => {
      expect(e.frame).toMatch(/^\d+$/);
      if (e.pola.includes(":")) {
        expect(e.contoh).toBeTruthy();
        expect(cocokPola(e.pola, e.contoh!.split("/"))).not.toBeNull();
        for (const lain of LAYAR_MISI.slice(i + 1)) {
          if (!lain.pola.includes(":")) expect(cocokPola(e.pola, lain.pola.split("/"))).toBeNull();
        }
      }
    });
    expect(new Set(LAYAR_MISI.map((e) => e.pola)).size).toBe(LAYAR_MISI.length);
  });
});
