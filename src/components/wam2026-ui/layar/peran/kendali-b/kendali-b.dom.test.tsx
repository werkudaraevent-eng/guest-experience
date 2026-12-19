import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/panitia",
  useRouter: () => ({ back: vi.fn(), push }),
}));

import type { ComponentType } from "react";
import { PenyediaDemo } from "../../../shell/Demo";
import { PenyediaToast } from "../../../ui/Toast";
import type { Peran } from "../../../data/types";
import type { PropsLayar } from "../../tipe";
import { cocokPola } from "../../tipe";
import { LAYAR_KENDALI_B } from "./registri";
import { TAHAP, podium } from "./data-lokal";
import { BINGO_SKOR_KELOMPOK } from "../../../data/game-bingo";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  push.mockClear();
});

function pasang(Komponen: ComponentType<PropsLayar>, param: Record<string, string> = {}, peran: Peran = "panitia") {
  return render(
    <PenyediaDemo peranAwal={peran}>
      <PenyediaToast>
        <Komponen param={param} />
      </PenyediaToast>
    </PenyediaDemo>,
  );
}

function entri(frame: string, pola?: string) {
  const e = LAYAR_KENDALI_B.find((x) => x.frame === frame && (!pola || x.pola === pola));
  if (!e) throw new Error(`entri ${frame} tidak ada`);
  const param = e.contoh ? cocokPola(e.pola, e.contoh.split("/"))! : {};
  return { e, param };
}

const TEKS_KUNCI: Record<string, string[]> = {
  "77301": ["Tinjauan Bingo", "Perlu ditinjau 3", "Banding 1", "Lolos AI 34", "Candid Duo · Chill 75 · dikirim Rani 20.17", "Foto gelap", "Catatan AI · 62%", "Trick Eye · dikirim 20.18 · AI 61%", "Keputusan terkirim ke HP tim dalam 10 detik."],
  "77394": ["Tolak kiriman", "Candid Duo · Kelompok Paralayang · 20.17", "Wajah sulit dikenali", "Tim tetap bisa foto ulang, sisa 4 dari 5", "Konfirmasi tolak"],
  "77458": ["Audit sekilas. Ketuk foto untuk melihat detail dan membatalkan bila ada kecurangan.", "Paralayang · AI 94%", "Kayutangan · AI 87%", "38 kotak sah malam ini", "34 lolos AI, 4 disetujui panitia. Skor dikunci sebelum Award Night."],
  "77553": ["Detail foto", "Lampion Check", "Landmark · 100 poin", "Kelompok Paralayang · dikirim Rani 20.04", "Lolos AI · 94%", "Bagian dari Baris 1"],
  "77591": ["Night Bingo", "Ditutup 21.00", "00:42:40", "MOMEN TERBARU YANG SAH", "Street Food · Chill 75 · 20.16", "38", "kotak sah malam ini", "6 kelompok bermain · 16 kotak per papan", "Peringkat dibuka di Award Night Hari 3 pukul 18.00"],
  "78784": ["Tinjauan Wahana", "88", "wahana aktif", "Froggy · Seru · 150 pt", "Foto profil Nadia", "Pemegang slot: Nadia · dikirim 10.52", "CATATAN AI · 71%", "Hanya foto di papan nama", "Gold Mining Coaster · 10.48 · AI 64%", "Sesi tutup 13.00. Foto yang ragu diselesaikan paling lambat 17.00."],
  "78904": ["Status wahana", "3 slot per wahana untuk tiap kelompok", "DRAF", "Science Center dialihkan ke Indonesia Heritage Museum", "13 wahana utama", "Santai · 100 pt · perawatan sejak 09.40", "1 cadangan", "Santai · 100 pt · pengganti Science Center"],
  "79733": ["Finalisasi Award Night", "HARI 3 · 15.10", "3 dari 5 siap", "Batas 18.00", "Game 2 · Night Bingo", "Game 3 · Karaoke Battle", "55 dari 57 tersinkron", "Lihat 2 orang", "Buka antrean", "Aktif setelah 2 HP kereta tersinkron dan 2 foto Wahana selesai ditinjau."],
  "79823": ["HARI 3 · 17.20", "5 dari 5 siap", "0 antrean tinjauan · 129 wahana sah", "Setelah dikunci, skor tidak bisa diubah lagi."],
  "79909": ["Kunci skor final", "Kunci sekarang"],
  "79959": ["Kendali Layar Award Night", "Skor final terkunci · Layar besar terhubung", "Juara Kelompok Tugu · 895 poin", "Game 2 · Night Bingo", "Sedang tampil", "Layar besar dan HP peserta menampilkan podium Night Bingo.", "Buka Game 3 di layar", "Bisa dibuka setelah tahap 3", "Podium juara umum dan klasemen 6 kelompok, termasuk kolom Misi.", "Bisa dibuka setelah tahap 4"],
  "80063": ["Buka Game 3 Karaoke Battle", "Layar besar dan HP 60 peserta langsung menampilkan juara Karaoke Battle. Tahap yang sudah dibuka tidak bisa ditutup lagi.", "Buka sekarang"],
  "79596": ["Klasemen WAM", "Hanya untuk BOD", "Sementara", "Belum final: 2 foto Wahana masih ditinjau panitia dan 2 HP kereta belum tersinkron.", "HARI 3 · 15.10", "4.170", "3.324", "Juara per game", "Wahana Jatim Park 1", "Kelompok Coban Rondo"],
  "80124": ["Award Night WAM 2026", "Tahap 2 dari 5", "JUARA GAME 2", "Night Bingo", "Kotak sah · garis +300", "44 kotak sah dari 6 papan", "Coban Rondo", "Game 3 Karaoke Battle dibuka berikutnya. Klasemen lengkap tampil di Grand Reveal."],
  "80180": ["Tahap 5 dari 5", "GRAND REVEAL", "Juara umum WAM 2026", "Total = Spot + Bingo + Karaoke + Wahana + Misi.", "Hadiah untuk para juara diumumkan malam ini oleh MC"],
};

const ada = (t: string) =>
  expect(screen.getAllByText((_, el) => !!el && el.textContent === t && !Array.from(el.children).some((c) => c.textContent === t)).length, t).toBeGreaterThan(0);

describe("registri kendali-b", () => {
  it("tiap frame desain terdaftar dengan pola unik", () => {
    const frame = new Set(LAYAR_KENDALI_B.map((e) => e.frame));
    for (const f of ["77301", "77394", "77458", "77553", "77591", "78784", "78904", "79733", "79823", "79909", "79959", "80063", "79596", "80124", "80180"]) expect(frame.has(f)).toBe(true);
    const kunci = LAYAR_KENDALI_B.map((e) => `${e.pola}|${e.peran.join()}`);
    expect(new Set(kunci).size).toBe(kunci.length);
  });

  for (const e of LAYAR_KENDALI_B) {
    it(`render ${e.pola} (${e.frame}) tanpa galat dan teks kunci ada`, async () => {
      const galat = vi.spyOn(console, "error").mockImplementation(() => {});
      const param = e.contoh ? cocokPola(e.pola, e.contoh.split("/"))! : {};
      await act(async () => { pasang(e.komponen, param, e.peran[0]); });
      expect(galat).not.toHaveBeenCalled();
      galat.mockRestore();
      for (const t of TEKS_KUNCI[e.frame] ?? []) ada(t);
      expect(document.body.textContent).not.toMatch(/[\u2014\u2013!\u2026]/);
    });
  }
});

describe("data lokal", () => {
  it("urutan tahap ikut keputusan 17 Des dan podium Bingo dari skor", () => {
    expect(TAHAP.map((t) => t.judul).slice(1, 3)).toEqual(["Game 2 · Night Bingo", "Game 3 · Karaoke Battle"]);
    expect(podium(BINGO_SKOR_KELOMPOK)).toEqual([{ kelompok: "tugu", poin: 1400 }, { kelompok: "coban-rondo", poin: 1225 }, { kelompok: "paralayang", poin: 1125 }]);
  });
});

describe("interaksi", () => {
  it("Bingo: Tolak membuka sheet, alasan wajib, konfirmasi mengeluarkan kiriman", async () => {
    const { e } = entri("77301");
    await act(async () => { pasang(e.komponen); });
    fireEvent.click(screen.getByRole("button", { name: "Tolak" }));
    const sheet = screen.getByRole("dialog", { name: "Tolak kiriman" });
    const konfirmasi = within(sheet).getByRole("button", { name: "Konfirmasi tolak" }) as HTMLButtonElement;
    expect(konfirmasi.disabled).toBe(true);
    fireEvent.click(within(sheet).getByRole("button", { name: /Foto buram/ }));
    expect(konfirmasi.disabled).toBe(false);
    fireEvent.click(konfirmasi);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Perlu ditinjau 2")).toBeTruthy();
    expect(screen.getByText(/Kiriman Candid Duo ditolak/)).toBeTruthy();
  });

  it("Bingo: Setujui, baris daftar membuka kiriman, segmen Banding dan audit", async () => {
    const { e } = entri("77301");
    await act(async () => { pasang(e.komponen); });
    fireEvent.click(screen.getByRole("button", { name: /Buka kiriman Kelompok Cangar/ }));
    expect(screen.getByText("Street Food · Chill 75 · dikirim 20.19")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Setujui" }));
    expect(screen.getByText("Perlu ditinjau 2")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Banding 1" }));
    expect(screen.getByText("Speed & Gravity · Rides 150 · dikirim 20.21")).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Lolos AI 34" }));
    const ubin = screen.getByRole("link", { name: /Detail Lampion Check, Paralayang/ });
    expect(ubin.getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/panitia/night-bingo/audit/paralayang/lampion-check");
    fireEvent.click(screen.getByRole("button", { name: "Aturan pemeriksa otomatis" }));
    expect(screen.getByText("Keyakinan AI minimal 85%")).toBeTruthy();
  });

  it("Detail foto: Batalkan persetujuan membuka dialog lalu kembali ke audit", async () => {
    const { e, param } = entri("77553", "panitia/night-bingo/audit/:kelompok/:misi");
    await act(async () => { pasang(e.komponen, param); });
    expect(screen.queryByRole("alertdialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Batalkan persetujuan" }));
    const dialog = screen.getByRole("alertdialog", { name: "Batalkan persetujuan Lampion Check" });
    expect(within(dialog).getByText(/Poin tim turun dari 750 menjadi 350/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Batalkan persetujuan" }));
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/panitia/night-bingo/audit");
  });

  it("Wahana: tolak tanpa alasan memberi galat, dengan alasan mengeluarkan foto", async () => {
    const { e } = entri("78784");
    await act(async () => { pasang(e.komponen); });
    fireEvent.click(screen.getByRole("button", { name: "Tolak" }));
    expect(screen.getByText("Pilih alasan bila ditolak dulu.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Kursi tidak terlihat/ }));
    fireEvent.click(screen.getByRole("button", { name: "Tolak" }));
    expect(screen.getAllByText(/Kelompok Tugu/).length).toBeGreaterThan(0);
    expect(screen.queryByText("Froggy · Seru · 150 pt")).toBeNull();
    expect(screen.getByText("Gold Mining Coaster · Adrenalin · 220 pt")).toBeTruthy();
  });

  it("Status wahana: saklar dan ubah jumlah slot", async () => {
    const { e } = entri("78904");
    await act(async () => { pasang(e.komponen); });
    const saklar = screen.getByRole("switch", { name: "Science Center, Tutup" });
    fireEvent.click(saklar);
    expect(screen.getByRole("switch", { name: "Science Center, Aktif" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Ubah jumlah slot" }));
    fireEvent.click(screen.getByRole("button", { name: /4 slot/ }));
    fireEvent.click(screen.getByRole("button", { name: "Simpan jumlah slot" }));
    expect(screen.getByText("4 slot per wahana untuk tiap kelompok")).toBeTruthy();
  });

  it("Finalisasi: kunci nonaktif saat antrean, aktif saat siap lalu pindah ke kendali", async () => {
    const { e } = entri("79733");
    await act(async () => { pasang(e.komponen); });
    expect((screen.getByRole("button", { name: "Kunci skor final" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Lihat 2 orang" }));
    expect(screen.getByRole("dialog", { name: "2 HP belum tersinkron" })).toBeTruthy();
    expect(screen.getByText("Rina")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Buka antrean" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/panitia/wahana");
    cleanup();
    const siap = entri("79823").e;
    await act(async () => { pasang(siap.komponen); });
    fireEvent.click(screen.getByRole("button", { name: "Kunci skor final" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Kunci sekarang" }));
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/panitia/award-night/layar");
  });

  it("Kendali: buka tahap 3 lewat konfirmasi, tahap 4 jadi berikutnya", async () => {
    const { e } = entri("79959");
    await act(async () => { pasang(e.komponen); });
    fireEvent.click(screen.getByRole("button", { name: "Buka Game 3 di layar" }));
    const dialog = screen.getByRole("alertdialog", { name: "Buka Game 3 Karaoke Battle" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Buka sekarang" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByText("Juara Kelompok Tugu · 1.400 poin")).toBeTruthy();
    expect(screen.getByText("Layar besar dan HP peserta menampilkan podium Karaoke Battle.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Buka Game 4 di layar" })).toBeTruthy();
  });
});
