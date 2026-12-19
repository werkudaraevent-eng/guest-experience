import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let jalur = "/dev-preview/wam2026-ui/app/momen";
vi.mock("next/navigation", () => ({
  usePathname: () => jalur,
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));

import { AppShell } from "../../shell/AppShell";
import { cariEntri } from "../tipe";
import { LAYAR_MOMEN } from "./registri";

afterEach(() => cleanup());

async function tampilkan(pola: string) {
  const entri = LAYAR_MOMEN.find((x) => x.pola === pola);
  if (!entri) throw new Error(`entri ${pola} tidak ada`);
  jalur = `/dev-preview/wam2026-ui/app/${pola}`;
  const Komponen = entri.komponen;
  const galat = vi.spyOn(console, "error").mockImplementation(() => {});
  await act(async () => {
    render(<AppShell><Komponen param={{}} /></AppShell>);
  });
  const panggilan = galat.mock.calls.filter((c) => !String(c[0]).includes("act("));
  galat.mockRestore();
  return panggilan;
}

const TEKS_KUNCI: Record<string, string[]> = {
  momen: ["Momen", "Timeline", "Instan", "Mozaik WAM 2026", "8 fotomu ada di mozaik", "Rani", "Paralayang · Kereta ke Malang · 10.02", "1/3", "Sari, Laras, dan 22 lainnya", "Lihat semua 12 komentar", "Fotonya keren banget"],
  "momen/pilih-reaksi": ["Suka", "Tepuk tangan", "Keren", "Lucu"],
  "momen/unggahan-baru": ["3 unggahan baru"],
  "momen/mengunggah": ["Mengunggah 2 foto", "Foto 1 dari 2", "Batal"],
  "momen/memuat": ["Timeline"],
  "momen/kosong": ["Belum ada momen", "Foto pertama dari acara muncul di sini. Ketuk Foto untuk mulai.", "Ambil foto"],
  "momen/offline": ["Offline. Menampilkan momen yang sudah dimuat.", "Laras", "Pagi cerah sebelum ke stasiun.", "Tulis komentar pertama"],
  "momen/galat": ["Momen belum dapat dimuat", "Periksa sambungan internetmu, lalu coba lagi.", "Coba lagi"],
  "momen/komentar": ["Komentar", "12", "Nanti sore kita foto di stasiun ya", "Siap, sesudah makan siang", "Hapus", "Laporkan"],
  "momen/komentar/membalas": ["Membalas Raka"],
  "momen/komentar/hapus": ["Hapus komentarmu?", "Komentar hilang dari unggahan ini dan tidak bisa dikembalikan.", "Hapus komentar"],
  "momen/komentar/laporkan": ["Laporkan komentar", "Panitia meninjau laporanmu. Penulis komentar tidak tahu siapa yang melapor.", "Alasan", "Kasar atau menyinggung", "Kirim laporan"],
  "momen/komentar/kosong": ["Belum ada komentar", "Tulis komentar pertama untuk foto Laras."],
  "momen/komentar/offline": ["Offline. Komentar terkirim saat sambungan kembali.", "Komentarmu disembunyikan panitia", "Belum terkirim", "Kirim ulang"],
  "momen/reaksi": ["Reaksi", "24 orang memberi reaksi untuk foto Rani", "Semua 24", "Maya"],
  "momen/instan": ["Rani · 10.02", "25 reaksi", "Lihat semua 12 komentar"],
  "momen/instan/berikutnya": ["Laras · 07.05", "Tulis komentar pertama"],
  "momen/instan/memuat": ["Instan"],
  "momen/instan/kosong": ["Belum ada momen"],
  "momen/instan/offline": ["Offline. Menampilkan momen yang sudah dimuat.", "Laras · 07.05"],
  "momen/instan/galat": ["Momen belum dapat dimuat", "Coba lagi"],
  "momen/instan/komentar": ["Komentar", "Fotonya keren banget"],
  "momen/instan/terkirim": ["Terkirim. Salinan asli juga tersimpan di HP."],
  "momen/instan/gagal-simpan": ["Foto asli belum bisa disimpan di HP. Fotomu tetap terkirim."],
  "momen/mozaik": ["Mozaik", "842", "dari 1.200 foto", "fotoku", "peserta ikut", "Tandai fotoku", "Disusun dari semua foto Momen untuk semua peserta, bukan lomba. Tayang juga di TV venue."],
  "momen/mozaik/belum-ada": ["Ambil foto", "Fotomu belum ada di mozaik", "Kirim foto untuk semua peserta."],
  "momen/mozaik/lengkap": ["Mozaik lengkap · 1.200 foto", "1.200", "foto terkumpul", "Tandai fotoku", "Foto baru tetap tampil di Momen."],
  "momen/mozaik/ditandai": ["Fotoku ditandai", "8 fotomu ada di mozaik"],
  "momen/mozaik/cara-kerja": ["MOZAIK", "Satu foto, satu kotak", "Hanya foto untuk semua peserta", "Tayang di TV venue", "Hapus fotomu", "Aturan main"],
  "momen/mozaik/aturan": ["Ini yang perlu kamu tahu soal mozaik.", "Foto jadi kotak", "Laporkan foto", "Oke, siap"],
  "momen/mozaik/memuat": ["Memuat mozaik. Foto muncul satu per satu."],
  "momen/mozaik/galat": ["Foto belum dapat dimuat", "Coba lagi"],
};

const ada = (t: string) => expect(screen.getAllByText(t, { exact: true, normalizer: (x) => x.replace(/\s+/g, " ").trim() }).length, t).toBeGreaterThan(0);

describe("Momen dan Mozaik (desain 13, 14, 26)", () => {
  it("registri: frame angka, pola unik, momen/:id paling akhir", () => {
    const pola = LAYAR_MOMEN.map((x) => x.pola);
    for (const x of LAYAR_MOMEN) expect(x.frame, x.pola).toMatch(/^\d+$/);
    const kunci = LAYAR_MOMEN.map((x) => x.contoh ?? x.pola);
    expect(new Set(kunci).size).toBe(kunci.length);
    expect(pola[pola.length - 1]).toBe("momen/:id");
    expect(cariEntri(LAYAR_MOMEN, ["momen", "mozaik"], "peserta")?.entri.frame).toBe("14920");
    expect(cariEntri(LAYAR_MOMEN, ["momen", "rani-kereta"], "peserta")?.entri.pola).toBe("momen/:id");
  });

  for (const [pola, teks] of Object.entries(TEKS_KUNCI)) {
    it(`${pola} tampil tanpa galat`, async () => {
      const galat = await tampilkan(pola);
      expect(galat).toEqual([]);
      for (const t of teks) ada(t);
    });
  }

  it("teks tanpa tanda pisah panjang, tanda seru, atau elipsis", async () => {
    for (const pola of Object.keys(TEKS_KUNCI)) {
      await tampilkan(pola);
      expect(document.body.textContent ?? "", pola).not.toMatch(/[—–!…]/);
      cleanup();
    }
  });

  it("Timeline ke Instan lewat switch", async () => {
    await tampilkan("momen");
    fireEvent.click(screen.getByRole("tab", { name: "Instan" }));
    expect(screen.getByText("25 reaksi")).toBeTruthy();
  });

  it("menulis komentar menambah daftar dan jumlah", async () => {
    await tampilkan("momen/komentar");
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Tulis komentar"), { target: { value: "Aku juga ikut" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Kirim komentar" }));
    expect(within(dialog).getByText("Aku juga ikut")).toBeTruthy();
    expect(within(dialog).getByText("13")).toBeTruthy();
  });

  it("hapus komentar sendiri menghilangkannya", async () => {
    await tampilkan("momen/komentar/hapus");
    fireEvent.click(screen.getByRole("button", { name: "Hapus komentar" }));
    expect(screen.queryByText("Aku ikut foto nanti sore")).toBeNull();
  });

  it("Instan: panah kanan pindah ke foto berikutnya", async () => {
    await tampilkan("momen/instan");
    fireEvent.keyDown(screen.getByRole("group", { name: /Foto Rani/ }), { key: "ArrowRight" });
    await act(async () => { await new Promise((r) => setTimeout(r, 260)); });
    expect(screen.getByText("Laras · 07.05")).toBeTruthy();
  });

  it("Mozaik: Tandai fotoku menampilkan 8 penanda", async () => {
    await tampilkan("momen/mozaik/lengkap");
    fireEvent.click(screen.getByRole("button", { name: "Tandai fotoku" }));
    expect(screen.getByRole("button", { name: "Fotoku ditandai" })).toBeTruthy();
    expect(screen.getByText("8 fotomu ada di mozaik")).toBeTruthy();
  });
});
