import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/momen/jejak-karbon",
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import { PenyediaDemo } from "../../../shell/Demo";
import { PenyediaToast } from "../../../ui";
import { Tema } from "../../../theme/Tema";
import { cocokPola } from "../../tipe";
import { LAYAR_KARBON } from "./registri";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

/** Teks kunci per frame, persis dari desain halaman 14. */
const TEKS: Record<string, string[]> = {
  "45535": ["129", "Sekitar rata-rata peserta", "Dari mana asalnya", "3 malam, sekamar 2 orang", "Langkah kecil", "Bawa tumbler", "Detail keseluruhan"],
  "81741": ["JEJAK KARBONMU", "Panduan Jejak karbon", "Asal angkamu", "BOTOL PLASTIK", "720 km"],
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
  "46559": ["Botol plastik: siapa yang mengisinya?", "Panitia dan intern. Peserta tidak mengisi apa pun.", "Lihat tur lagi", "Buka Jejak karbon"],
  "46698": ["TUR JEJAK KARBON", "1 dari 4", "Ini angka kamu", "Lewati tur", "Berikutnya"],
  "46795": ["2 dari 4", "Dari mana angkanya"],
  "46892": ["3 dari 4", "Rincian menjelaskan angkanya"],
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
});
