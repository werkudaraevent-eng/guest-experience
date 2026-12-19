import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/panitia",
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import type { Peran } from "../../../data/types";
import { PenyediaDemo } from "../../../shell/Demo";
import { PenyediaToast } from "../../../ui/Toast";
import type { PropsLayar } from "../../tipe";
import { hitungUbahJam, barisHari, ubahanAwal } from "./rundown-model";
import { LAYAR_PANITIA_INTI } from "./registri";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

async function tampil(Komponen: ComponentType<PropsLayar>, peran: Peran = "panitia") {
  await act(async () => {
    render(
      <PenyediaDemo peranAwal={peran}>
        <PenyediaToast>
          <Komponen param={{}} />
        </PenyediaToast>
      </PenyediaDemo>,
    );
  });
}

const layar = (frame: string) => {
  const e = LAYAR_PANITIA_INTI.find((x) => x.frame === frame);
  if (!e) throw new Error(`frame ${frame} tidak terdaftar`);
  return e;
};

/** Teks kunci per frame (spasi ganda desain dirapatkan oleh pencocok teks). */
const KUNCI: Record<string, string[]> = {
  "85978": ["Reza", "Kamu panitia", "2 hal perlu perhatian · Seksi Acara", "Buka Alat panitia", "08.00 sampai 12.00 · Aula Utama, lantai 1", "Absen menyala", "12.00 sampai 13.00 · Restoran lantai 1"],
  "47681": ["Sedang berjalan", "08.00-12.00 · Aula Utama · lantai 1", "3 foto dilaporkan", "6 orang belum absen", "Kelola", "Game dan misi"],
  "47802": ["Kelola", "Rundown live", "Jejak karbon"],
  "47883": ["Panitia"],
  "47922": ["Tidak ada koneksi. Data yang tampil mungkin belum yang terbaru.", "3 foto dilaporkan"],
  "48047": ["Halaman tidak ditemukan", "Periksa lagi tautannya, atau buka WAM dari ikon di HP.", "Kembali ke WAM"],
  "124033": ["Jadwal tiap game ada di Agenda. Dari sini panitia membuka kendali dan tinjauan.", "5 bukti foto menunggu", "Buka dan tutup sesi tebak lokasi", "Kunci skor sebelum diumumkan"],
  "48081": ["07.00 sampai 08.00", "Sedang berlangsung", "Dibatalkan", "diubah Galih · 07.50", "Teras lantai 2", "16.00 sampai 16.30"],
  "48201": ["Pindah tempat", "Batalkan sesi", "Absen untuk sesi ini", "Sesi wajib. Peserta absen di tablet wajah pintu ruang."],
  "54612": ["23/60", "Tadinya Aula Utama · lantai 1", "Pemaparan departemen pindah tempat", "Kini di Ruang Melati · lantai 2, tadinya Aula Utama · lantai 1."],
  "48317": ["Tadinya 08.00 sampai 12.00 · +30 menit", "Sesi berikutnya ikut bergeser +30 menit", "12.30 sampai 13.30 · tadinya 12.00 sampai 13.00", "16.00 sampai 16.30 · tetap"],
  "54833": ["Alasan (ikut di notifikasi)", "36/100", "Jam pemaparan departemen berubah", "Kini 08.30 sampai 12.30, tadinya 08.00 sampai 12.00. Pemaparan butuh waktu lebih panjang."],
  "48465": ["Tadinya 08.00 sampai 12.00 · +60 menit", "12.00 sampai 13.00 · tetap", "Bentrok. Centang atau ubah jamnya."],
  "48609": ["Jadwal ini baru saja diubah Galih. Muat ulang untuk melihat jam terbaru.", "Muat ulang"],
  "48762": ["08.30 sampai 12.30", "12.30 sampai 13.30", "Kabar terkirim ke 60 orang"],
  "48894": ["Jam 12.30-13.30, tadinya 12.00-13.00", "Jam 08.30-12.30, tadinya 08.00-12.00", "Tempat Teras lantai 2, tadinya Lobi timur", "Galih · Sel, 5 Jan · 20.15 · dikabari 60 orang"],
  "49025": ["Batalkan sesi ini?", "Sesi tampil dicoret di Agenda. Peserta diberi kabar.", "Kembali"],
  "54728": ["Selesai keesokan harinya?", "Jam selesai lebih awal dari jam mulai, jadi sesi berakhir besok: Kam, 7 Jan · 00.30.", "Ya, selesai besok"],
  "49130": ["Tidak ada koneksi. Jadwal yang tampil mungkin belum yang terbaru.", "Pemaparan departemen"],
  "49254": ["Belum ada sesi di hari ini", "Rundown diisi lewat WAM"],
  "49310": ["Rundown live", "Sel"],
};

describe("registri panitia-inti", () => {
  it("semua frame yang ditugaskan terdaftar dengan pola unik", () => {
    expect(LAYAR_PANITIA_INTI.map((e) => e.frame).sort()).toEqual(Object.keys(KUNCI).sort());
    const kunci = LAYAR_PANITIA_INTI.map((e) => `${e.pola}|${e.peran.join(",")}`);
    expect(new Set(kunci).size).toBe(kunci.length);
  });

  for (const e of LAYAR_PANITIA_INTI) {
    it(`${e.frame} ${e.judul}`, async () => {
      await tampil(e.komponen, e.peran[0]);
      for (const t of KUNCI[e.frame]) expect(screen.getAllByText(t).length, t).toBeGreaterThan(0);
    });
  }
});

describe("model ubah jam", () => {
  const daftar = barisHari(2, ubahanAwal(), "hari-2");
  const target = daftar.find((b) => b.id === "h2-pemaparan")!;
  const lanjut = daftar.filter((b) => b.id !== target.id && !b.batal && b.mulai >= target.selesai);

  it("+30 menit menggeser Makan siang dan berhenti di Rehat kopi yang tetap", () => {
    const h = hitungUbahJam(target, lanjut, "08.30", "12.30", {});
    expect(h.geser).toBe(30);
    expect(h.daftar.map((d) => [d.baris.judul, d.centang, d.baru?.mulai])).toEqual([["Makan siang", true, "12.30"], ["Rehat kopi", false, undefined]]);
  });

  it("Makan siang dilepas pada +60 menit jadi bentrok", () => {
    const h = hitungUbahJam(target, lanjut, "08.00", "13.00", { "h2-makan-siang": false });
    expect(h.adaBentrok).toBe(true);
    expect(h.daftar.map((d) => d.baris.judul)).toEqual(["Makan siang"]);
  });

  it("jam selesai sebelum jam mulai berarti selesai besok", () => {
    expect(hitungUbahJam(target, lanjut, "08.00", "00.30", {}).besok).toBe(true);
  });
});

describe("interaksi Rundown live", () => {
  it("ubah jam dari baris sampai tersimpan, lalu riwayat mencatatnya", async () => {
    await tampil(layar("48081").komponen);
    fireEvent.click(screen.getByRole("button", { name: "Ubah jam Pemaparan departemen" }));
    const sheet = screen.getByRole("dialog", { name: "Ubah jam · Pemaparan departemen" });
    expect(within(sheet).getByRole("button", { name: "Simpan" })).toHaveProperty("disabled", true);
    fireEvent.change(within(sheet).getByLabelText("Mulai"), { target: { value: "08.30" } });
    fireEvent.change(within(sheet).getByLabelText("Selesai"), { target: { value: "12.30" } });
    expect(within(sheet).getByText("Sesi berikutnya ikut bergeser +30 menit")).toBeTruthy();
    fireEvent.click(within(sheet).getByRole("button", { name: "Simpan" }));

    const alasan = screen.getByRole("dialog", { name: /Ubah jam\s+·\s+Pemaparan departemen/ });
    fireEvent.change(within(alasan).getByLabelText("Alasan (ikut di notifikasi)"), { target: { value: "Pemaparan butuh waktu lebih panjang." } });
    expect(within(alasan).getByText("36/100")).toBeTruthy();
    expect(within(alasan).getByText("Jam pemaparan departemen berubah")).toBeTruthy();
    await act(async () => {
      fireEvent.click(within(alasan).getByRole("button", { name: "Simpan" }));
    });

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Kabar terkirim ke 60 orang")).toBeTruthy();
    expect(screen.getByText("08.30 sampai 12.30")).toBeTruthy();
    expect(screen.getByText("12.30 sampai 13.30")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Riwayat perubahan" }));
    const riwayat = screen.getByRole("dialog", { name: "Riwayat perubahan" });
    expect(within(riwayat).getByText("Jam 08.30-12.30, tadinya 08.00-12.00")).toBeTruthy();
    expect(within(riwayat).getByText("Jam 12.30-13.30, tadinya 12.00-13.00")).toBeTruthy();
  });

  it("melepas sesi yang tumpang tindih memberi bentrok dan Simpan nonaktif", async () => {
    await tampil(layar("48317").komponen);
    const sheet = screen.getByRole("dialog");
    fireEvent.click(within(sheet).getByRole("checkbox", { name: /Makan siang/ }));
    expect(within(sheet).getByText("Bentrok. Centang atau ubah jamnya.")).toBeTruthy();
    expect(within(sheet).getByRole("button", { name: "Simpan" })).toHaveProperty("disabled", true);
  });

  it("jam selesai lebih awal meminta konfirmasi selesai besok", async () => {
    await tampil(layar("48081").komponen);
    fireEvent.click(screen.getByRole("button", { name: "Ubah jam Pemaparan departemen" }));
    fireEvent.change(screen.getByLabelText("Selesai"), { target: { value: "00.30" } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(screen.getByText("Jam selesai lebih awal dari jam mulai, jadi sesi berakhir besok: Kam, 7 Jan · 00.30.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ubah jam" }));
    expect(screen.getByLabelText("Selesai")).toHaveProperty("value", "00.30");
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    fireEvent.click(screen.getByRole("button", { name: "Ya, selesai besok" }));
    expect(screen.getByLabelText("Alasan (ikut di notifikasi)")).toBeTruthy();
  });

  it("menu sesi: batalkan sesi lewat konfirmasi, pindah tempat dengan pratinjau", async () => {
    await tampil(layar("48081").komponen);
    expect(screen.getAllByText("Dibatalkan")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Pilihan sesi Makan siang" }));
    fireEvent.click(screen.getByRole("button", { name: "Batalkan sesi" }));
    expect(screen.getByText("Batalkan sesi ini?")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Batalkan sesi" }));
    });
    expect(screen.getAllByText("Dibatalkan")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Pilihan sesi Pemaparan departemen" }));
    const absen = screen.getByRole("switch", { name: "Absen untuk sesi ini" });
    fireEvent.click(absen);
    expect(absen.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Pindah tempat" }));
    const pindah = screen.getByRole("dialog", { name: "Pindah tempat" });
    expect(within(pindah).getByRole("button", { name: "Simpan" })).toHaveProperty("disabled", true);
    fireEvent.change(within(pindah).getByLabelText("Tempat"), { target: { value: "Ruang Melati · lantai 2" } });
    expect(within(pindah).getByText("Pemaparan departemen pindah tempat")).toBeTruthy();
    await act(async () => {
      fireEvent.click(within(pindah).getByRole("button", { name: "Simpan" }));
    });
    expect(screen.getByText("Ruang Melati · lantai 2")).toBeTruthy();
  });

  it("pemilih hari menampilkan sesi Hari 3", async () => {
    await tampil(layar("48081").komponen);
    fireEvent.click(screen.getByRole("button", { name: /Kam/ }));
    expect(screen.getByText("Wahana Jatim Park 1")).toBeTruthy();
  });

  it("diubah orang lain: Muat ulang mengembalikan jam terbaru", async () => {
    await tampil(layar("48609").komponen);
    fireEvent.click(screen.getByRole("button", { name: "Muat ulang" }));
    expect(screen.queryByText("Muat ulang")).toBeNull();
    expect(screen.getByLabelText("Mulai")).toHaveProperty("value", "08.00");
  });
});

describe("Hub panitia", () => {
  it("peserta yang membuka Alat panitia mendapat halaman tidak ditemukan", async () => {
    await tampil(layar("47681").komponen, "peserta");
    expect(screen.getByText("Halaman tidak ditemukan")).toBeTruthy();
  });

  it("tautan Hub menuju layar area peran", async () => {
    await tampil(layar("47681").komponen);
    expect(screen.getByRole("link", { name: /Rundown live/ }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/panitia/rundown");
    expect(screen.getByRole("link", { name: /3 foto dilaporkan/ }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/panitia/moderasi");
    expect(screen.getByRole("link", { name: /6 orang belum absen/ }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/panitia/absen");
  });
});
