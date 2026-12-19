import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
const back = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/dev-preview/wam2026-ui/app/game/guess-the-spot",
  useRouter: () => ({ push, back }),
}));

import { PenyediaDemo } from "../../../shell/Demo";
import { Tema } from "../../../theme/Tema";
import { PenyediaToast } from "../../../ui";
import type { PropsLayar } from "../../tipe";
import { RUTE_GTS, bacaSimpanan } from "./alur";
import { HasilTingkatGtsBenar, HasilTingkatGtsSalah, HasilTingkatGtsTawaranBonus } from "./HasilTingkatGts";
import { HubGtsBelumDibuka, HubGtsDibuka, HubGtsFotoBelumTerunduh } from "./HubGts";
import { KartuBerandaGts } from "./KartuBerandaGts";
import { MenyusunGts1, MenyusunGtsLewatTarget } from "./MenyusunGts";
import { PembukaGtsRingkas } from "./PembukaGts";
import { buatSusunan } from "./puzzle";
import { RangkumanGtsDenganBonus, RangkumanGtsTanpaBonus } from "./RangkumanGts";
import { LAYAR_GTS } from "./registri";
import { TebakGtsLayar } from "./TebakGts";

const APP = "/dev-preview/wam2026-ui/app/";

function pasang(K: ComponentType<PropsLayar>, param: Record<string, string> = {}) {
  return render(
    <Tema>
      <PenyediaDemo>
        <PenyediaToast>
          <K param={param} />
        </PenyediaToast>
      </PenyediaDemo>
    </Tema>,
  );
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  push.mockClear();
  vi.useRealTimers();
});

describe("registri Guess the Spot", () => {
  it("21 layar peserta, frame dan pola unik, semua bisa dirender", async () => {
    expect(LAYAR_GTS).toHaveLength(21);
    expect(new Set(LAYAR_GTS.map((e) => e.frame)).size).toBe(21);
    expect(new Set(LAYAR_GTS.map((e) => e.pola)).size).toBe(21);
    for (const e of LAYAR_GTS) {
      expect(e.peran).toEqual(["peserta"]);
      expect(e.keadaan).toBe("hari-1");
      const param: Record<string, string> = {};
      if (e.contoh) {
        const pola = e.pola.split("/");
        e.contoh.split("/").forEach((seg, i) => {
          if (pola[i]?.startsWith(":")) param[pola[i].slice(1)] = seg;
        });
      }
      await act(async () => {
        pasang(e.komponen, param);
      });
      cleanup();
    }
  });
});

describe("Hub", () => {
  it("P02: dua sesi, anggota tim, tombol Mulai sesi 1 ke Pembuka", async () => {
    await act(async () => {
      pasang(HubGtsDibuka);
    });
    expect(screen.getByText("Perjalanan hari ini")).toBeTruthy();
    expect(screen.getByText("Kelompok Paralayang")).toBeTruthy();
    expect(screen.getByText("Sekitar 1,5 jam sebelum tiba")).toBeTruthy();
    expect(screen.getByText("Selesai 7")).toBeTruthy();
    expect(screen.getByText("Tidak ikut (izin) 1")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Mulai sesi 1" }).getAttribute("href")).toBe(APP + RUTE_GTS.pembuka);
    expect(screen.getByRole("link", { name: "Cara main dan poin" })).toBeTruthy();
  });

  it("P02b: kedua sesi belum dibuka, tanpa tombol mulai", async () => {
    await act(async () => {
      pasang(HubGtsBelumDibuka);
    });
    expect(screen.getAllByText("Belum dibuka")).toHaveLength(2);
    expect(screen.queryByText("Mulai sesi 1")).toBeNull();
  });

  it("P02c: foto belum terunduh, Mulai sesi 1 mati, Coba lagi bekerja", async () => {
    await act(async () => {
      pasang(HubGtsFotoBelumTerunduh);
    });
    expect(screen.getByText("Foto sesi belum terunduh")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Mulai sesi 1" }) as HTMLButtonElement).disabled).toBe(true);
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    act(() => {
      vi.advanceTimersByTime(1300);
    });
    expect(push).toHaveBeenCalledWith(APP + RUTE_GTS.hub);
  });
});

describe("Pembuka", () => {
  it("P03 ke P03b: lipatan rincian poin membuka tabel", async () => {
    await act(async () => {
      pasang(PembukaGtsRingkas);
    });
    expect(screen.getByText("Susun foto, tebak tempatnya")).toBeTruthy();
    const lipat = screen.getByRole("button", { name: /Lihat rincian poin/ });
    expect(lipat.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(lipat);
    expect(screen.getByRole("button", { name: /Sembunyikan rincian poin/ }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("45 / 27")).toBeTruthy();
    expect(screen.getByText("Bonus · 64 keping")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Mulai tingkat 1" }));
    expect(push).toHaveBeenCalledWith(APP + RUTE_GTS.susun(1));
  });
});

describe("Menyusun", () => {
  it("P04: 16 keping, 9 pas di awal, tukar dua keping, selesai ke Foto utuh", async () => {
    await act(async () => {
      pasang(MenyusunGts1);
    });
    expect(screen.getByText("TINGKAT 1 DARI 4 · 16 KEPING")).toBeTruthy();
    expect(screen.getByText("9/16")).toBeTruthy();
    expect(screen.getByText("Selesai sebelum 01:00")).toBeTruthy();
    const papan = screen.getByRole("group", { name: /Papan puzzle 16 keping/ });
    const keping = within(papan).getAllByRole("button");
    expect(keping).toHaveLength(16);

    // Susunan awal sama dengan yang dibuat layar (semai tetap), lalu selesaikan dengan tukar dua-dua.
    let s = buatSusunan(16, 16 * 7 + 1, 9);
    fireEvent.click(keping[0]);
    expect(keping[0].getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(keping[0]);
    expect(keping[0].getAttribute("aria-pressed")).toBe("false");
    for (let slot = 0; slot < 16; slot++) {
      if (s[slot] === slot) continue;
      const dari = s.indexOf(slot);
      fireEvent.click(within(papan).getAllByRole("button")[slot]);
      fireEvent.click(within(papan).getAllByRole("button")[dari]);
      s = s.slice();
      [s[slot], s[dari]] = [s[dari], s[slot]];
    }
    expect(screen.getByText("16/16")).toBeTruthy();
    expect(screen.getByText("Foto utuh")).toBeTruthy();
    expect(push).toHaveBeenCalledWith(APP + RUTE_GTS.fotoUtuh(1));
    expect(bacaSimpanan().waktu["1"]).toBeTypeOf("number");
  });

  it("P04c: tahan untuk lihat foto sekali, lalu Foto sudah dilihat", async () => {
    await act(async () => {
      pasang(MenyusunGts1);
    });
    fireEvent.pointerDown(screen.getByRole("button", { name: /Tahan untuk lihat foto/ }));
    expect(screen.getByRole("img", { name: "Foto utuh sedang diintip" })).toBeTruthy();
    act(() => {
      window.dispatchEvent(new Event("pointerup"));
    });
    expect(screen.queryByRole("img", { name: "Foto utuh sedang diintip" })).toBeNull();
    expect((screen.getByRole("button", { name: /Foto sudah dilihat/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("P04d: lewat target, poin susun turun ke angka kecil", async () => {
    await act(async () => {
      pasang(MenyusunGtsLewatTarget);
    });
    expect(screen.getByText("Lewat target 02:00")).toBeTruthy();
    expect(screen.getByText("Susun +36")).toBeTruthy();
    expect(screen.getByText("21/25")).toBeTruthy();
    expect(screen.getByText("95")).toBeTruthy();
  });
});

describe("Tebak", () => {
  it("P06a ke P06b: satu kali jawab, jawaban benar, lalu ke Hasil", async () => {
    await act(async () => {
      pasang(TebakGtsLayar, { tingkat: "1" });
    });
    expect(screen.getByText("Foto ini di mana?")).toBeTruthy();
    expect(screen.getByText("Satu kali jawab. Benar +50.")).toBeTruthy();
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: /Alun-Alun Kota Batu/ }));
    expect(screen.getByText("Benar")).toBeTruthy();
    expect((screen.getByRole("button", { name: /Alun-Alun Kota Batu/ }) as HTMLButtonElement).closest("fieldset")?.disabled).toBe(true);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(push).toHaveBeenCalledWith(APP + RUTE_GTS.hasil(1, true));
  });

  it("P06c: jawaban salah memberi Salah dan menandai Jawaban", async () => {
    await act(async () => {
      pasang(TebakGtsLayar, { tingkat: "2" });
    });
    fireEvent.click(screen.getByRole("button", { name: /Jatim Park 1/ }));
    expect(screen.getByText("Salah")).toBeTruthy();
    expect(screen.getByText("Jawaban")).toBeTruthy();
  });
});

describe("Hasil dan Rangkuman", () => {
  it("P07a: tingkat 1 benar, +95, lanjut ke tingkat 2", async () => {
    await act(async () => {
      pasang(HasilTingkatGtsBenar, { tingkat: "1" });
    });
    expect(screen.getByText("Jawabanmu tepat")).toBeTruthy();
    expect(screen.getByText("+95")).toBeTruthy();
    expect(screen.getByText("Susun cepat · 00:52")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Lanjut ke tingkat 2, 25 keping" }).getAttribute("href")).toBe(APP + RUTE_GTS.susun(2));
  });

  it("P07b: tingkat 2 salah, tebak +0, total sesi 155", async () => {
    await act(async () => {
      pasang(HasilTingkatGtsSalah, { tingkat: "2" });
    });
    expect(screen.getByText("Jawabanmu Jatim Park 1. Yang benar:")).toBeTruthy();
    expect(screen.getByText("Tebak salah")).toBeTruthy();
    expect(screen.getByText("+0")).toBeTruthy();
    expect(screen.getByText("155")).toBeTruthy();
  });

  it("P07c: tawaran bonus sesudah tingkat 4, total 406", async () => {
    await act(async () => {
      pasang(HasilTingkatGtsTawaranBonus, { jawaban: "benar" });
    });
    expect(screen.getByRole("link", { name: "Coba tingkat bonus, 64 keping (+50)" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Selesai, lihat hasil sesi" }).getAttribute("href")).toBe(APP + RUTE_GTS.rangkumanTanpaBonus);
    expect(screen.getByText("406")).toBeTruthy();
  });

  it("P08a dan P08b: 456 dengan bonus, 406 tanpa bonus", async () => {
    await act(async () => {
      pasang(RangkumanGtsDenganBonus);
    });
    expect(screen.getByText("456")).toBeTruthy();
    expect(screen.getByText("poin, termasuk bonus +50")).toBeTruthy();
    expect(screen.getByText("Bonus · 64 keping")).toBeTruthy();
    cleanup();
    await act(async () => {
      pasang(RangkumanGtsTanpaBonus);
    });
    expect(screen.getByText("406")).toBeTruthy();
    expect(screen.queryByText("Bonus · 64 keping")).toBeNull();
    expect(screen.getByRole("link", { name: "Kembali ke Guess the Spot" })).toBeTruthy();
  });

  it("P01: kartu Beranda Guess the Spot", async () => {
    await act(async () => {
      render(<Tema><KartuBerandaGts /></Tema>);
    });
    expect(screen.getByText("7 dari 9 yang ikut sudah main")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Buka game" }).getAttribute("href")).toBe(APP + RUTE_GTS.hub);
  });
});
