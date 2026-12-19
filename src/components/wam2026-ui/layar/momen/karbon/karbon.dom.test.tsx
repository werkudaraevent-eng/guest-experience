import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/momen/jejak-karbon",
  useRouter: () => ({ back: vi.fn(), push }),
}));

import { PenyediaDemo } from "../../../shell/Demo";
import { PenyediaToast } from "../../../ui";
import { Tema } from "../../../theme/Tema";
import { cocokPola } from "../../tipe";
import { LAYAR_KARBON } from "./registri";
import { ISIAN_AWAL, KUNCI_SIMPAN } from "./hitung";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  push.mockClear();
});

/** Teks kunci per frame, persis dari desain halaman 14. */
const TEKS: Record<string, string[]> = {
  "45535": ["129", "Sekitar rata-rata peserta", "Dari mana asalnya", "3 malam, sekamar 2 orang", "Kereta rombongan, pulang-pergi", "94 kg", "0,7 kg", "Isi perjalananmu", "Langkah kecil", "Bawa tumbler", "Detail keseluruhan"],
  "81741": ["JEJAK KARBONMU", "Panduan Jejak karbon", "Dari mana asalnya", "12 porsi", "23 kg"],
  "81931": ["Isi jejak karbon", "PERKIRAANMU", "129", "Berangkat", "Pulang dengan cara yang sama", "Berdua", "Porsi makan selama acara", "Simpan"],
  "45606": ["7,8 t", "Total seluruh acara", "Rata-rata per peserta", "PER SUMBER, SELURUH ACARA", "5,7 t · 73%", "Katalog emisi"],
  "45669": ["Emisi = data kegiatan × faktor emisi.", "FAKTOR EMISI (KG CO₂E)", "Mobil / minibus", "0,21007", "Perlu dicek"],
  "47076": [],
  "47101": ["Jejakmu belum bisa dihitung", "Menunggu data: angkamu muncul setelah tiket, kamar, dan rundown makan diisi panitia.", "Panduan Jejak karbon"],
  "47292": ["Offline. Data terakhir 08.20.", "129"],
  "44940": ["Panduan", "Panduan belum tersedia"],
  "46614": ["Ketuk untuk pindah", "1. Apa itu jejak karbon", "9. Cek pemahaman"],
  "46073": ["Bagian 1 dari 9", "Apa itu jejak karbon", "Pelatihan"],
  "46109": ["Cara membaca kartumu", "122", "Kamar · 94 kg · 77%", "Sebelumnya"],
  "46175": ["Kereta 720 km × 0,0164 kg per penumpang-km", "Kalau ada yang keliru", "Buka Bantuan"],
  "46237": ["5 botol × 0,1 kg", "Contoh di atas bersama-sama menambah 1,2 kg ke angkamu."],
  "46310": ["Caranya", "Dari Magelang, mobil, 120 km sekali jalan, pulang-pergi", "Ternyata ikut rombongan"],
  "46372": ["EMPAT DARI 13 FAKTOR ITU", "kg per kamar-malam", "62,7"],
  "46434": ["Empat langkah kecil, sesuai yang dihitung di acara ini.", "Ikut rombongan bila bisa"],
  "46495": ["Kenapa angkaku beda dengan temanku?", "Apakah ada yang harus dibayar atau ditanam?"],
  "46559": ["Botol plastik: siapa yang mengisinya?", "Panitia dan intern. Kamu cukup mengisi perjalanan, kamar, dan makan.", "Lihat tur lagi", "Buka Jejak karbon"],
  "46698": ["TUR JEJAK KARBON", "1 dari 4", "Ini angka kamu", "Lewati tur", "Berikutnya"],
  "46795": ["2 dari 4", "Isi sendiri", "Isi perjalananmu"],
  "46892": ["3 dari 4", "Dari mana angkanya"],
  "46979": ["4 dari 4", "Panduan lengkap di sini", "Selesai"],
  "45892": ["Selamat pagi", "Rani", "Jejak karbon", "Rincian", "perkiraan panitia", "0,7 kg"],
  "45778": ["Angkamu muncul setelah panitia mengisi datanya."],
  "45964": [],
  "45995": ["Offline. Data terakhir 08.20.", "perkiraan panitia"],
};

const LARANGAN = /[—–!…]/;

function pasang(entri: (typeof LAYAR_KARBON)[number]) {
  const jalur = entri.contoh ?? entri.pola;
  const param = cocokPola(entri.pola, jalur.split("/")) ?? {};
  const Komponen = entri.komponen;
  return render(
    <PenyediaDemo>
      <PenyediaToast>
        <Tema><Komponen param={param} /></Tema>
      </PenyediaToast>
    </PenyediaDemo>,
  );
}

describe("Jejak karbon peserta (halaman 14)", () => {
  it("setiap entri punya frame dan teks kunci", () => {
    for (const e of LAYAR_KARBON) expect(TEKS[e.frame], e.frame).toBeDefined();
    expect(new Set(LAYAR_KARBON.map((e) => e.frame)).size).toBe(LAYAR_KARBON.length);
  });

  for (const entri of LAYAR_KARBON) {
    it(`${entri.contoh ?? entri.pola} (frame ${entri.frame})`, async () => {
      const galat = vi.spyOn(console, "error").mockImplementation(() => {});
      let wadah!: HTMLElement;
      await act(async () => {
        wadah = pasang(entri).container;
      });
      for (const t of TEKS[entri.frame]) {
        expect(screen.getAllByText((_, el) => el?.textContent === t).length, `${entri.frame}: ${t}`).toBeGreaterThan(0);
      }
      expect(LARANGAN.test(document.body.textContent ?? ""), `${entri.frame}: tanda terlarang`).toBe(false);
      wadah.querySelectorAll("button:not([aria-label])").forEach((b) => expect(b.textContent?.trim(), "tombol tanpa nama").toBeTruthy());
      expect(galat).not.toHaveBeenCalled();
      galat.mockRestore();
    });
  }

  it("memuat memakai skeleton berstatus", async () => {
    await act(async () => {
      pasang(LAYAR_KARBON.find((e) => e.frame === "47076")!);
    });
    expect(screen.getByRole("status", { name: "Memuat Jejak karbon" })).toBeTruthy();
  });

  it("Detail keseluruhan dan Katalog emisi bisa dibuka dari halaman utama", async () => {
    await act(async () => {
      pasang(LAYAR_KARBON[0]);
    });
    expect(screen.queryByText("7,8 t")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Detail keseluruhan/ }));
    expect(screen.getByText("7,8 t")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Katalog emisi/ }));
    expect(screen.getByText("Emisi = data kegiatan × faktor emisi.")).toBeTruthy();
  });

  it("tanya jawab: butir pertama terbuka, butir lain terbuka saat diketuk", async () => {
    await act(async () => {
      pasang(LAYAR_KARBON.find((e) => e.frame === "46495")!);
    });
    const tombol = screen.getByRole("button", { name: "Siapa yang mengubah angkaku?" });
    expect(tombol.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(tombol);
    expect(tombol.getAttribute("aria-expanded")).toBe("true");
  });

  it("Semua bagian: sheet terbuka di bagian 1 dan bisa ditutup", async () => {
    await act(async () => {
      pasang(LAYAR_KARBON.find((e) => e.frame === "46614")!);
    });
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByRole("link", { name: /1\. Apa itu jejak karbon/ }).getAttribute("aria-current")).toBe("page");
    fireEvent.click(screen.getByRole("button", { name: "Tutup" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("baca saja tanpa tombol isi", async () => {
    await act(async () => {
      pasang(LAYAR_KARBON.find((e) => e.frame === "81741")!);
    });
    expect(screen.queryByRole("link", { name: /Isi perjalananmu/ })).toBeNull();
  });

  it("rincian paling banyak empat baris kategori, tanpa ubin", async () => {
    let wadah!: HTMLElement;
    await act(async () => {
      wadah = pasang(LAYAR_KARBON[0]).container;
    });
    const rincian = screen.getByRole("region", { name: "Dari mana asalnya" });
    expect(rincian.querySelectorAll("[class*='barisRincian']").length).toBe(4);
    expect(wadah.textContent).not.toContain("BOTOL PLASTIK");
  });
});

describe("Isi jejak karbon oleh peserta", () => {
  const isi = () => LAYAR_KARBON.find((e) => e.frame === "81931")!;

  it("tombol di halaman menuju formulir isi", async () => {
    await act(async () => {
      pasang(LAYAR_KARBON[0]);
    });
    expect(screen.getByRole("link", { name: /Isi perjalananmu/ }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/momen/jejak-karbon/isi");
  });

  it("pilih motor 90 km, simpan, angka halaman dan kartu Beranda ikut berubah", async () => {
    await act(async () => {
      pasang(isi());
    });
    const berangkat = screen.getByRole("radiogroup", { name: "Berangkat: naik apa" });
    fireEvent.click(within(berangkat).getByRole("radio", { name: "Motor" }));
    fireEvent.change(screen.getByLabelText("Jarak sekali jalan (km)"), { target: { value: "90" } });
    expect(screen.getByText("138")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(push).toHaveBeenCalledWith("/dev-preview/wam2026-ui/app/momen/jejak-karbon");
    expect(sessionStorage.getItem(KUNCI_SIMPAN)).toContain("motor");
    cleanup();

    await act(async () => {
      pasang(LAYAR_KARBON[0]);
    });
    expect(screen.getAllByText((_, el) => el?.textContent === "138").length).toBeGreaterThan(0);
    expect(screen.getByText("Motor 90 km sekali jalan, pulang-pergi")).toBeTruthy();
    expect(screen.getByText(/Perkiraan dari isianmu\./)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Ubah isianmu/ })).toBeTruthy();
    cleanup();

    await act(async () => {
      pasang(LAYAR_KARBON.find((e) => e.contoh?.endsWith("kartu-beranda/terisi"))!);
    });
    expect(screen.getByText("138")).toBeTruthy();
    expect(screen.getByText("perkiraan dari isianmu")).toBeTruthy();
    expect(screen.getByText("20 kg")).toBeTruthy();
  });

  it("pulang berbeda dan kamar sendiri", async () => {
    await act(async () => {
      pasang(isi());
    });
    fireEvent.click(screen.getByRole("switch", { name: "Pulang dengan cara yang sama" }));
    const pulang = screen.getByRole("radiogroup", { name: "Pulang: naik apa" });
    fireEvent.click(within(pulang).getByRole("radio", { name: "Mobil" }));
    fireEvent.change(screen.getByLabelText("Jarak sekali jalan (km)"), { target: { value: "100" } });
    fireEvent.click(screen.getByRole("radio", { name: "Sendiri" }));
    // 5,9 kereta + 21,0 mobil + 188,1 kamar + 22,8 makan + 0,7 perangkat
    expect(screen.getByText("239")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(push).toHaveBeenCalled();
  });

  it("jarak kosong: galat di kolom, tidak tersimpan", async () => {
    await act(async () => {
      pasang(isi());
    });
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Berangkat: naik apa" })).getByRole("radio", { name: "Mobil" }));
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    expect(screen.getByText("Isian belum tersimpan. Periksa kolom merah, lalu simpan lagi.")).toBeTruthy();
    expect(screen.getByText("Isi 1 sampai 2000 km.")).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(KUNCI_SIMPAN)).toBeNull();
  });

  it("pakai data panitia lagi menghapus isian", async () => {
    sessionStorage.setItem(KUNCI_SIMPAN, JSON.stringify({ ...ISIAN_AWAL, penghuni: 1 }));
    await act(async () => {
      pasang(isi());
    });
    expect(screen.getByRole("radio", { name: "Sendiri" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Pakai data panitia lagi" }));
    expect(sessionStorage.getItem(KUNCI_SIMPAN)).toBeNull();
    expect(push).toHaveBeenCalled();
  });
});
