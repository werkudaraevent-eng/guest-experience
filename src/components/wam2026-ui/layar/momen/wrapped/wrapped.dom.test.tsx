import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let jalur = "/dev-preview/wam2026-ui/app/momen/wrapped";
vi.mock("next/navigation", () => ({
  usePathname: () => jalur,
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import { AppShell } from "../../../shell/AppShell";
import { LAYAR_WRAPPED } from "./registri";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

async function tampilkan(contoh: string) {
  const entri = LAYAR_WRAPPED.find((e) => (e.contoh ?? e.pola) === contoh);
  if (!entri) throw new Error(`entri ${contoh} tidak ada`);
  jalur = `/dev-preview/wam2026-ui/app/${contoh}`;
  const kartu = contoh.startsWith("momen/wrapped/cerita/") ? contoh.split("/").pop()! : undefined;
  const Komponen = entri.komponen;
  const galat = vi.spyOn(console, "error").mockImplementation(() => {});
  await act(async () => {
    render(<AppShell><Komponen param={kartu ? { kartu } : {}} /></AppShell>);
  });
  const panggilan = galat.mock.calls.filter((c) => !String(c[0]).includes("act("));
  galat.mockRestore();
  return panggilan;
}

const TEKS_KUNCI: Record<string, string[]> = {
  "momen/wrapped": ["WAM Wrapped", "Mulai cerita", "Tidak ikut WAM Wrapped", "RANGKUMAN PRIBADIMU"],
  "momen/wrapped/tidak-ikut": ["Tidak ikut WAM Wrapped?", "Tidak ikut", "Kembali"],
  "momen/wrapped/sedikit": ["Belum ada foto darimu", "Lihat kartu berikutnya"],
  "momen/wrapped/memuat": ["Menyiapkan ceritamu"],
  "momen/wrapped/offline": ["Tanpa internet.", "Ceritamu belum bisa dibuka", "Coba lagi"],
  "momen/wrapped/bagikan": ["Bagikan kartuku", "Gambar berisi namamu dan tiga angkamu.", "Simpan gambar"],
  "momen/wrapped/kartu-bagikan": ["Rani Wijaya", "3.859", "Poin kelompok"],
  "momen/wrapped/cerita/01": ["Rani Wijaya", "Ketuk untuk mulai"],
  "momen/wrapped/cerita/02": ["Kamu mengambil", "8", "foto selama empat hari"],
  "momen/wrapped/cerita/03": ["Hadir di 14 dari 16 sesi", "Sesi favoritmu"],
  "momen/wrapped/cerita/04": ["Rabu", "6 Januari 2027", "Hari paling aktif untukmu: 21 foto."],
  "momen/wrapped/cerita/05": ["Fotomu yang paling disukai", "38 reaksi", "11 kali"],
  "momen/wrapped/cerita/06": ["320", "POIN", "Foto kelompok lengkap"],
  "momen/wrapped/cerita/07": ["Jejak karbonmu", "129", "kg CO₂e", "Sekitar rata-rata peserta"],
  "momen/wrapped/cerita/08": ["Game Paralayang", "836", "Wahana Jatim Park 1"],
  "momen/wrapped/cerita/08b": ["Klasemen akhir", "3.859", "+1.672 poin WLM", "Lihat rincian"],
  "momen/wrapped/cerita/08c": ["Rincian poin WLM", "Guess the Spot, skormu", "Total pribadi", "Total bonus kelompok"],
  "momen/wrapped/cerita/09": ["Award Night-mu", "18.00", "017 / 060"],
  "momen/wrapped/cerita/10": ["Ada yang ingin menyapamu", "Baca ucapan tertulis", "0:48"],
  "momen/wrapped/cerita/10-offline": ["Tanpa internet. Video belum bisa diputar.", "Video bisa diputar lagi saat tersambung."],
  "momen/wrapped/cerita/10-memuat": ["Memuat video. Kalau terlalu lama, baca ucapan tertulisnya."],
  "momen/wrapped/cerita/10-belum": ["Video ucapan belum tersedia. Ini ucapan tertulisnya.", "Terima kasih sudah jadi bagian WAM."],
  "momen/wrapped/cerita/11": ["Sampai jumpa, Rani", "Bagikan kartuku", "Ulangi cerita", "Selesai"],
};

describe("WAM Wrapped (desain 27)", () => {
  it("setiap entri punya frame dan teks kunci", () => {
    for (const e of LAYAR_WRAPPED) {
      expect(e.frame).toMatch(/^\d+$/);
      expect(TEKS_KUNCI[e.contoh ?? e.pola], e.contoh ?? e.pola).toBeTruthy();
    }
    expect(LAYAR_WRAPPED).toHaveLength(Object.keys(TEKS_KUNCI).length);
  });

  for (const [contoh, teks] of Object.entries(TEKS_KUNCI)) {
    it(`${contoh} tampil tanpa galat`, async () => {
      const galat = await tampilkan(contoh);
      for (const t of teks) expect(screen.getAllByText(t).length, t).toBeGreaterThan(0);
      expect(galat).toEqual([]);
    });
  }

  it("panah kanan dan kiri berpindah kartu, segmen ikut", async () => {
    await tampilkan("momen/wrapped/cerita/01");
    expect(screen.getByText("Kartu 1 dari 12")).toBeTruthy();
    await act(async () => { fireEvent.keyDown(window, { key: "ArrowRight" }); });
    expect(screen.getByText("Kamu mengambil")).toBeTruthy();
    expect(screen.getByText("Kartu 2 dari 12")).toBeTruthy();
    await act(async () => { fireEvent.keyDown(window, { key: "ArrowLeft" }); });
    expect(screen.getByText("Ketuk untuk mulai")).toBeTruthy();
  });

  it("Lihat rincian membuka sheet Rincian poin WLM", async () => {
    await tampilkan("momen/wrapped/cerita/08b");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Lihat rincian" })); });
    expect(screen.getByRole("dialog", { name: "Rincian poin WLM" })).toBeTruthy();
  });

  it("Penutup: Bagikan kartuku membuka sheet, Ulangi cerita kembali ke kartu 1", async () => {
    await tampilkan("momen/wrapped/cerita/11");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Bagikan kartuku" })); });
    expect(screen.getByRole("dialog", { name: "Bagikan kartuku" })).toBeTruthy();
    await act(async () => { fireEvent.keyDown(document, { key: "Escape" }); });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Ulangi cerita" })); });
    expect(screen.getByText("Ketuk untuk mulai")).toBeTruthy();
  });

  it("Pengantar: Tidak ikut membuka sheet konfirmasi", async () => {
    await tampilkan("momen/wrapped");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Tidak ikut WAM Wrapped" })); });
    expect(screen.getByRole("dialog", { name: "Tidak ikut WAM Wrapped?" })).toBeTruthy();
  });
});
