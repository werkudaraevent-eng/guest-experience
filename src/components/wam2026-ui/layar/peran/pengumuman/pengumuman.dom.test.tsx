import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/panitia/pengumuman",
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import { PenyediaDemo } from "../../../shell/Demo";
import { PenyediaToast } from "../../../ui/Toast";
import { LAYAR_PENGUMUMAN } from "./registri";
import { Pengumuman } from "./Pengumuman";
import { hitungJangkauan } from "./data-lokal";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

async function pasang(el: React.ReactElement) {
  await act(async () => {
    render(<PenyediaDemo peranAwal="panitia"><PenyediaToast>{el}</PenyediaToast></PenyediaDemo>);
  });
}

const TEKS_KUNCI: Record<string, string[]> = {
  "50193": ["Pengumuman baru", "0/60", "0/300", "Menjangkau 60 orang · 52 dengan notifikasi HP aktif · 8 hanya di lonceng"],
  "50279": ["25/60", "95/300", "Finance, IT · 21 orang", "Menjangkau 21 orang · 19 dengan notifikasi HP aktif · 2 hanya di lonceng", "Besok"],
  "54981": ["Kayutangan, Tugu · 20 orang", "Pratinjau notifikasi", "WAM 2026", "sekarang", "Menjangkau 20 orang · 19 dengan notifikasi HP aktif · 1 hanya di lonceng"],
  "50374": ["Pilih penerima", "Hanya orang yang Main WAM-nya menyala.", "Selesai · 3 dipilih", "Hanya lonceng"],
  "55221": ["Pilih kelompok", "2 dipilih · 20 orang", "Coban Rondo"],
  "55081": ["Pilih departemen", "2 dipilih · 21 orang", "Pemasaran"],
  "50509": ["Kirim ke 21 orang?", "Tidak bisa ditarik setelah terkirim. 19 dengan notifikasi HP aktif, 2 hanya di lonceng."],
  "50589": ["Pengumuman terkirim", "Masuk ke lonceng 21 orang.", "Terkirim ke 19 perangkat · gagal 0 · tanpa perangkat 2", "Lihat siapa yang tanpa perangkat"],
  "50668": ["Tidak ada koneksi. Coba lagi saat sinyal kembali."],
  "50767": ["Terkirim", "Tersemat", "dikirim Dimas · Sel, 5 Jan · 19.40", "Terkirim ke 50 perangkat · gagal 2 · tanpa perangkat 8"],
  "50820": ["Lepas dari Beranda", "Hapus"],
  "50863": ["Hapus pengumuman ini?", "Hilang dari lonceng semua orang. Notifikasi yang sudah muncul di HP tetap ada.", "Hapus pengumuman"],
  "50901": ["Tidak ada koneksi. Pengumuman bisa dikirim saat sinyal kembali.", "25/60"],
  "50991": [],
};

describe("registri pengumuman", () => {
  it("empat belas frame, pola unik, semua panitia dengan tab Saya", () => {
    expect(LAYAR_PENGUMUMAN.map((e) => e.frame).sort()).toEqual(Object.keys(TEKS_KUNCI).sort());
    expect(new Set(LAYAR_PENGUMUMAN.map((e) => e.pola)).size).toBe(LAYAR_PENGUMUMAN.length);
    for (const e of LAYAR_PENGUMUMAN) {
      expect(e.pola.startsWith("panitia/pengumuman")).toBe(true);
      expect(e.peran).toEqual(["panitia"]);
      expect(e.tab).toBe("saya");
    }
  });

  for (const e of LAYAR_PENGUMUMAN) {
    it(`${e.frame} ${e.judul}`, async () => {
      const K = e.komponen;
      await pasang(<K param={{}} />);
      expect(screen.getByText("Pengumuman baru")).toBeTruthy();
      for (const t of TEKS_KUNCI[e.frame]) expect(screen.getAllByText(t).length).toBeGreaterThan(0);
      if (e.frame === "50991") expect(screen.getByRole("status", { name: "Memuat pengumuman" })).toBeTruthy();
    });
  }
});

describe("angka jangkauan cocok desain", () => {
  it("Semua, Finance dan IT, Kayutangan dan Tugu, tiga orang", () => {
    expect(hitungJangkauan({ mode: "semua", departemen: [], kelompok: [], orang: [] })).toMatchObject({ orang: 60, notifikasi: 52, lonceng: 8 });
    expect(hitungJangkauan({ mode: "departemen", departemen: ["finance", "it"], kelompok: [], orang: [] })).toMatchObject({ orang: 21, notifikasi: 19, lonceng: 2 });
    expect(hitungJangkauan({ mode: "kelompok", departemen: [], kelompok: ["kayutangan", "tugu"], orang: [] })).toMatchObject({ orang: 20, notifikasi: 19, lonceng: 1 });
    expect(hitungJangkauan({ mode: "orang", departemen: [], kelompok: [], orang: ["rani", "bagas", "laras"] })).toMatchObject({ orang: 3, notifikasi: 3, lonceng: 0 });
  });
});

describe("alur formulir", () => {
  it("isi, pilih departemen lewat sheet, konfirmasi, terkirim, masuk daftar", async () => {
    await pasang(<Pengumuman />);
    const kirim = () => screen.getAllByRole("button", { name: "Kirim" })[0] as HTMLButtonElement;
    expect(kirim().disabled).toBe(true);

    fireEvent.change(screen.getByLabelText("Judul"), { target: { value: "Bus berangkat 07.00" } });
    fireEvent.change(screen.getByLabelText("Isi"), { target: { value: "Kumpul di lobi." } });
    expect(screen.getByText("19/60")).toBeTruthy();
    expect(screen.getByText("15/300")).toBeTruthy();
    expect(kirim().disabled).toBe(false);
    expect((screen.getByLabelText("Judul") as HTMLInputElement).maxLength).toBe(60);
    expect((screen.getByLabelText("Isi") as HTMLTextAreaElement).maxLength).toBe(300);

    fireEvent.click(screen.getByRole("radio", { name: /Departemen tertentu/ }));
    const sheet = screen.getByRole("dialog", { name: "Pilih departemen" });
    const selesai = within(sheet).getByRole("button", { name: "Selesai" }) as HTMLButtonElement;
    expect(selesai.disabled).toBe(true);
    fireEvent.click(within(sheet).getByRole("checkbox", { name: /Finance/ }));
    fireEvent.click(within(sheet).getByRole("checkbox", { name: /^IT/ }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Selesai · 2 dipilih" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("radio", { name: /Departemen tertentu/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByText("Menjangkau 21 orang · 19 dengan notifikasi HP aktif · 2 hanya di lonceng")).toBeTruthy();

    fireEvent.click(kirim());
    const konfirmasi = screen.getByRole("dialog", { name: "Kirim ke 21 orang?" });
    fireEvent.click(within(konfirmasi).getByRole("button", { name: "Kirim" }));
    const hasil = screen.getByRole("dialog", { name: "Pengumuman terkirim" });
    expect(within(hasil).getByText("Masuk ke lonceng 21 orang.")).toBeTruthy();
    fireEvent.click(within(hasil).getByRole("button", { name: "Lihat siapa yang tanpa perangkat" }));
    const tanpa = screen.getByRole("dialog", { name: "Tanpa perangkat · 2 orang" });
    expect(within(tanpa).getByText("Salsa")).toBeTruthy();
    fireEvent.click(within(tanpa).getByRole("button", { name: "Tutup" }));

    expect((screen.getByLabelText("Judul") as HTMLInputElement).value).toBe("");
    expect(screen.getByText("Bus berangkat 07.00")).toBeTruthy();
    expect(screen.getByText("dikirim Reza · 08.20")).toBeTruthy();
  });

  it("pilih orang: cari, hanya lonceng, kosongkan", async () => {
    await pasang(<Pengumuman />);
    fireEvent.click(screen.getByRole("radio", { name: /Pilih orang/ }));
    const sheet = screen.getByRole("dialog", { name: "Pilih penerima" });
    fireEvent.change(within(sheet).getByLabelText("Cari nama atau departemen"), { target: { value: "putri" } });
    expect(within(sheet).getAllByRole("checkbox")).toHaveLength(1);
    fireEvent.click(within(sheet).getByRole("checkbox", { name: /Putri/ }));
    expect(within(sheet).getByRole("button", { name: "Selesai · 1 dipilih" })).toBeTruthy();
    fireEvent.change(within(sheet).getByLabelText("Cari nama atau departemen"), { target: { value: "" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Hanya lonceng" }));
    expect(within(sheet).getAllByRole("checkbox")).toHaveLength(8);
    fireEvent.click(within(sheet).getByRole("button", { name: "Kosongkan" }));
    expect(within(sheet).getByText("0 dipilih")).toBeTruthy();
  });

  it("sematkan memunculkan Sampai; kirim tes memunculkan pratinjau", async () => {
    await pasang(<Pengumuman />);
    expect(screen.queryByLabelText("Sampai")).toBeNull();
    fireEvent.click(screen.getByRole("switch", { name: "Sematkan di Beranda" }));
    fireEvent.change(screen.getByLabelText("Sampai"), { target: { value: "jum-8" } });
    expect(screen.getByText("Lusa")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Kirim tes ke saya" }));
    expect(screen.getByText("Pratinjau notifikasi")).toBeTruthy();
  });

  it("galat kirim sekali, lalu berhasil", async () => {
    const Galat = LAYAR_PENGUMUMAN.find((e) => e.frame === "50668")!.komponen;
    await pasang(<Galat param={{}} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Kirim" })[0]);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Kirim" }));
    expect(screen.queryByRole("dialog", { name: "Pengumuman terkirim" })).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Kirim" })[0]);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Kirim" }));
    expect(screen.getByRole("dialog", { name: "Pengumuman terkirim" })).toBeTruthy();
  });

  it("detail terkirim: lepas dari Beranda, lalu hapus", async () => {
    const Daftar = LAYAR_PENGUMUMAN.find((e) => e.frame === "50767")!.komponen;
    await pasang(<Daftar param={{}} />);
    fireEvent.click(screen.getByRole("button", { name: /Jadwal pemaparan bergeser/ }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Lepas dari Beranda" }));
    expect(screen.queryByText("Tersemat")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Jadwal pemaparan bergeser/ }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Hapus" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Hapus pengumuman ini?" })).getByRole("button", { name: "Hapus pengumuman" }));
    expect(screen.queryByText("Jadwal pemaparan bergeser")).toBeNull();
    expect(screen.getByText("Kumpul di lobi pukul 06.30")).toBeTruthy();
  });
});
