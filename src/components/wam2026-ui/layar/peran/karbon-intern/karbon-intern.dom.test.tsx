import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app",
  useRouter: () => ({ back: vi.fn(), push }),
}));

import type { Peran } from "../../../data/types";
import { PenyediaDemo } from "../../../shell/Demo";
import { PenyediaToast } from "../../../ui/Toast";
import { LAYAR_KARBON_INTERN } from "./registri";
import { resetToko } from "./toko";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  resetToko();
  push.mockClear();
});

async function pasang(isi: ReactNode, peran: Peran = "panitia") {
  await act(async () => {
    render(
      <PenyediaDemo peranAwal={peran}>
        <PenyediaToast>{isi}</PenyediaToast>
      </PenyediaDemo>,
    );
  });
}

function entri(frame: string) {
  const e = LAYAR_KARBON_INTERN.find((x) => x.frame === frame);
  if (!e) throw new Error(`frame ${frame} tidak terdaftar`);
  return e;
}

async function buka(frame: string, param: Record<string, string> = {}) {
  const e = entri(frame);
  const K = e.komponen;
  await pasang(<K param={param} />, e.peran[0]);
}

const TEKS_KUNCI: Record<string, { param?: Record<string, string>; teks: string[] }> = {
  "81827": { teks: ["Isi jejak karbon", "48 dari 60 terisi", "Belum lengkap (12)", "Terisi (48)", "Paralayang · Berangkat sendiri, Perangkat belum", "Stasiun Tugu Yogyakarta ke Malang · 56 peserta"] },
  "82621": { teks: ["Hanya untuk panitia dan intern"] },
  "82100": { teks: ["49 dari 60 terisi", "Terisi (49)", "Belum lengkap (11)", "Paralayang · 129 kg", "Tersimpan untuk Rani · 129 kg"] },
  "82402": { teks: ["Offline. 2 isian menunggu dikirim, terkirim sendiri saat tersambung.", "Paralayang · Perangkat dicatat"] },
  "82505": { teks: ["Isi jejak karbon"] },
  "82567": { teks: ["60 dari 60 terisi", "Belum lengkap (0)", "Terisi (60)", "Semua sudah terisi", "Tidak ada peserta yang menunggu. Angka di kartu peserta sudah lengkap."] },
  "82218": { teks: ["Perjalanan rombongan", "56 dari 60 peserta. 4 berangkat sendiri.", "Simpan perjalanan rombongan"] },
  "82028": { param: { id: "nanda" }, teks: ["Nanda", "Paralayang · Sales · Kamar 220", "20", "180 km × 0,11 kg per km. Motor dihitung per kendaraan.", "Simpan untuk Nanda", "Dicatat atas nama Tegar (intern). Panitia bisa mengubahnya lagi."] },
  "82296": { param: { id: "rani" }, teks: ["Isian Rani belum tersimpan. Periksa kolom merah, lalu simpan lagi.", "Isi 0 sampai 72 jam.", "0 kg"] },
  "81931": { param: { id: "rani" }, teks: ["Rani Wijaya", "Paralayang · Kreatif · Kamar 214", "129", "Kereta rombongan", "Kamar 214 · 3 malam", "0,5 kg", "0,2 kg", "0,0 kg", "Simpan untuk Rani", "Terakhir dicatat Alya (intern) · Hari 2, 08.40"] },
  "82668": { teks: ["SELAMAT PAGI", "Tegar", "Jaga pos 3 Night Bingo", "Kumpul kru 18.30, mulai 19.30", "Koordinator Reza", "2 dari 6 selesai", "Album dokumentasi", "Tugu dan Cangar", "Bawa power bank malam ini"] },
  "83736": { teks: ["Tegar"] },
  "83791": { teks: ["Offline. Data terakhir 08.20. Tugas dan jam tetap bisa dilihat.", "Lihat tugas"] },
  "82781": { teks: ["Rab, 6 Jan", "Kumpul kru", "Batu Night Spectacular · tutup 21.00", "Sedang berlangsung"] },
  "82958": { teks: ["2 dari 6 selesai", "Dibagi oleh panitia. Centang setelah selesai.", "Jaga pos 3 Night Bingo · 19.30"] },
  "83138": { teks: ["Belum ada tugas"] },
  "83062": { param: { id: "pos-bingo" }, teks: ["Detail tugas", "Belum selesai", "Game 2 · kamu bertugas, tidak ikut bermain", "19.30 sampai 21.00", "Arahkan kelompok ke kotak Lampion Check.", "Reza", "Tandai selesai"] },
  "83182": { teks: ["Unggah foto", "Pemaparan departemen", "Sedang mengirim", "12 dari 30", "12 terkirim · 0 gagal · 18 menunggu", "Mengirim 45%", "Ambil foto", "Pilih dari galeri"] },
  "83267": { teks: ["Offline. 18 foto antre, terkirim sendiri saat tersambung.", "IMG_3045.jpg", "Jangan hapus foto dari galeri sebelum statusnya Masuk album."] },
  "83349": { teks: ["Kamu mencatat untuk Tugu dan Cangar. Panitia bisa melihat dan mengubah catatanmu.", "11 dari 20 terisi", "Tugu dan Cangar (20)", "Semua (60)", "Tugu · 131 kg"] },
  "83440": { teks: ["Game", "Game 2 · Night Bingo", "Game 3 · Karaoke Battle", "Klasemen WAM", "Terkunci sampai 18.00"] },
  "83525": { teks: ["Klasemen sementara", "Dibuka panitia", "Kelompok Tugu", "3.150", "2.980", "2.760"] },
  "83620": { teks: ["Saya", "Tegar Pratama", "Intern · seksi Acara", "Lantai 1 · kamar kru", "Kereta rombongan Hari 1", "Panduan intern"] },
};

describe("registri karbon-intern", () => {
  it("23 frame terdaftar, pola+peran unik", () => {
    expect(LAYAR_KARBON_INTERN).toHaveLength(23);
    const kunci = LAYAR_KARBON_INTERN.flatMap((e) => e.peran.map((p) => `${e.pola}|${p}`));
    expect(new Set(kunci).size).toBe(kunci.length);
    expect(Object.keys(TEKS_KUNCI).sort()).toEqual(LAYAR_KARBON_INTERN.map((e) => e.frame).sort());
  });

  for (const e of LAYAR_KARBON_INTERN) {
    it(`${e.frame} ${e.judul}: teks kunci tampil`, async () => {
      const k = TEKS_KUNCI[e.frame];
      await buka(e.frame, k.param);
      for (const t of k.teks) expect(screen.getAllByText(t).length, t).toBeGreaterThan(0);
    });
  }
});

describe("interaksi", () => {
  it("simpan formulir Rani: toast, pindah ke daftar, Rani masuk Terisi", async () => {
    await buka("81931", { id: "rani" });
    fireEvent.click(screen.getByRole("button", { name: "Simpan untuk Rani" }));
    expect(screen.getByText("Tersimpan untuk Rani · 129 kg")).toBeTruthy();
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/panitia/jejak-karbon");
    cleanup();
    await buka("81827");
    expect(screen.getByText("49 dari 60 terisi")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Terisi (49)" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("Paralayang · 129 kg")).toBeTruthy();
  });

  it("laptop di atas 72 jam: galat, Tutup menutup pesan", async () => {
    await buka("81931", { id: "rani" });
    fireEvent.change(screen.getByLabelText("Laptop, jam pakai"), { target: { value: "90" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan untuk Rani" }));
    expect(screen.getByRole("alert").textContent).toContain("Isian Rani belum tersimpan");
    expect(screen.getByText("Isi 0 sampai 72 jam.")).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Tutup" }));
    expect(screen.queryByText(/Isian Rani belum tersimpan/)).toBeNull();
  });

  it("berangkat sendiri: matikan pulang-pergi menghitung ulang", async () => {
    await buka("82028", { id: "nanda" });
    fireEvent.click(screen.getByRole("switch", { name: "Pulang-pergi" }));
    expect(screen.getByText("90 km × 0,11 kg per km. Motor dihitung per kendaraan.")).toBeTruthy();
    expect(screen.getByText("10")).toBeTruthy();
  });

  it("rombongan: Bus memunculkan Orang per kendaraan, simpan kembali ke daftar", async () => {
    await buka("82218");
    expect(screen.queryByLabelText("Orang per kendaraan")).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Bus" }));
    expect((screen.getByLabelText("Orang per kendaraan") as HTMLInputElement).value).toBe("30");
    fireEvent.click(screen.getByRole("button", { name: "Simpan perjalanan rombongan" }));
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/panitia/jejak-karbon");
  });

  it("daftar: cari nama dan pindah tab", async () => {
    await buka("81827");
    fireEvent.change(screen.getByLabelText("Cari nama"), { target: { value: "nan" } });
    expect(screen.getByText("Nanda")).toBeTruthy();
    expect(screen.queryByText("Bagas")).toBeNull();
    fireEvent.change(screen.getByLabelText("Cari nama"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("tab", { name: "Terisi (48)" }));
    expect(screen.getByText("Coban Rondo · 136 kg")).toBeTruthy();
  });

  it("intern: tab Semua memakai hitungan seluruh peserta", async () => {
    await buka("83349");
    fireEvent.click(screen.getByRole("tab", { name: "Semua (60)" }));
    expect(screen.getByText("48 dari 60 terisi")).toBeTruthy();
  });

  it("Tugasku: centang menambah hitungan", async () => {
    await buka("82958");
    fireEvent.click(screen.getByRole("checkbox", { name: "Selesai: Catat perangkat Jejak karbon" }));
    expect(screen.getByText("3 dari 6 selesai")).toBeTruthy();
  });

  it("Detail tugas: koordinator lewat menu Bantuan tanpa Telepon/WhatsApp, Tandai selesai mengubah status", async () => {
    await buka("83062", { id: "pos-bingo" });
    expect(screen.getByText("Hubungi lewat menu Bantuan")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Telepon" })).toBeNull();
    expect(screen.queryByRole("button", { name: "WhatsApp" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tandai selesai" }));
    expect(screen.getAllByText("Selesai").length).toBeGreaterThan(0);
    expect((screen.getByRole("button", { name: "Tandai selesai" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("Unggah: pilih berkas menambah antrean, Ganti album membuka sheet", async () => {
    await buka("83182");
    const berkas = new File(["x"], "IMG_9001.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Pilih dari galeri"), { target: { files: [berkas] } });
    expect(screen.getByText("IMG_9001.jpg")).toBeTruthy();
    expect(screen.getByText("12 dari 31")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Ganti album/ }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByText("Night Bingo"));
    expect(screen.getByText("Night Bingo")).toBeTruthy();
  });

  it("Agenda: pindah ke Hari 3", async () => {
    await buka("82781");
    fireEvent.click(screen.getByRole("tab", { name: "Hari 3" }));
    expect(screen.getByText("Kam, 7 Jan")).toBeTruthy();
  });

  it("Saya: baris Kamar membuka sheet", async () => {
    await buka("83620");
    fireEvent.click(screen.getByRole("button", { name: /Kamar/ }));
    expect(within(screen.getByRole("dialog")).getByText("Lantai 1 · kamar kru")).toBeTruthy();
  });
});
