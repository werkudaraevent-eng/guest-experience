import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let jalur = "/dev-preview/wam2026-ui/app/saya/klasemen";
vi.mock("next/navigation", () => ({
  usePathname: () => jalur,
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import { AppShell, LayarApp } from "../../../shell";
import { LAYAR_KLASEMEN } from "./registri";
import { barisRincian, hasilKomponen, rincianRapor, tahapMenunggu } from "./data-lokal";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

async function buka(path: string, hari = "hari-3") {
  jalur = `/dev-preview/wam2026-ui/app/${path}`;
  sessionStorage.setItem("wam2026-ui-demo", JSON.stringify({ peran: "peserta", keadaan: hari }));
  const galat = vi.spyOn(console, "error").mockImplementation(() => {});
  await act(async () => {
    render(<AppShell><LayarApp /></AppShell>);
  });
  expect(galat).not.toHaveBeenCalled();
  galat.mockRestore();
}

const ada = (t: string | RegExp) => expect(screen.getAllByText(t).length).toBeGreaterThan(0);
const teksLarangan = /[\u2014\u2013!\u2026]/;

describe("data turunan klasemen", () => {
  it("juara per game dan peringkat kelompokmu sesuai desain 79229", () => {
    expect(hasilKomponen("spot")).toEqual({ juara: { kelompok: "tugu", poin: 895 }, kelompokmu: { kelompok: "paralayang", poin: 836, peringkat: 3, dari: 6 } });
    expect(hasilKomponen("bingo").juara.poin).toBe(1400);
    expect(hasilKomponen("bingo").kelompokmu).toMatchObject({ poin: 1125, peringkat: 3 });
  });
  it("tahap menunggu dan rincian mengikuti urutan Bingo Game 2, Karaoke Game 3", () => {
    expect(tahapMenunggu(2).map((t) => t.judul)).toEqual(["Game 3 · Karaoke Battle", "Game 4 · Wahana Jatim Park 1", "Juara umum WAM 2026"]);
    expect(rincianRapor().map((r) => r.judul)).toEqual(["Guess the Spot, rata-rata kelompok", "Night Bingo", "Karaoke Battle", "Wahana Jatim Park 1", "Misi"]);
    expect(barisRincian({ spot: 895, bingo: 1400, karaoke: 982, wahana: 653, misi: 240 })).toEqual(["Spot 895 · Bingo 1.400", "Karaoke 982 · Wahana 653", "Misi 240"]);
  });
  it("registri: tiap entri punya frame, literal sebelum pola umum", () => {
    expect(LAYAR_KLASEMEN.map((e) => e.frame)).toEqual(["79112", "79355", "79496", "79112", "79229"]);
  });
});

describe("layar klasemen peserta", () => {
  it("P01a terkunci di Hari 3 (79112)", async () => {
    await buka("saya/klasemen", "hari-3");
    ada("Diumumkan di Award Night");
    ada("Hari 3, Kamis 7 Januari, mulai pukul 18.00");
    ada("Terkunci sampai 18.00");
    ada("Game 2 · Night Bingo");
    ada("Game 3 · Karaoke Battle");
    expect(screen.getAllByText("Menunggu pengumuman")).toHaveLength(5);
    ada("Ikut dihitung");
    ada("Hadiah diumumkan saat Award Night");
    expect(document.body.textContent).not.toMatch(teksLarangan);
  });

  it("Klasemen jadi final di Hari 4 (79496), baris kelompokmu ke Rapor", async () => {
    await buka("saya/klasemen", "hari-4");
    ada("Final · dibuka di Grand Reveal");
    ada("Total = Spot + Bingo + Karaoke + Wahana + Misi");
    ada("4.170");
    ada("Kelompokmu");
    ada("Hadiah diumumkan malam ini oleh MC");
    const tautan = screen.getByRole("link", { name: /Buka Rapor Kelompokku/ });
    expect(tautan.getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/saya/klasemen/rapor");
  });

  it("Award Night sebelum waktunya: undangan, tanpa hasil (B2)", async () => {
    await buka("saya/award-night", "hari-3");
    ada("Ketuk segel untuk membuka");
    expect(screen.queryByText("Award Night berlangsung")).toBeNull();
    expect(screen.queryByText("Sudah dibuka")).toBeNull();
  });

  it("P01b Award Night, dua tahap dibuka (79229)", async () => {
    await buka("saya/award-night", "hari-4");
    ada("Award Night berlangsung");
    ada("2 dari 5 tahap dibuka");
    expect(screen.getAllByText("Sudah dibuka")).toHaveLength(2);
    ada("1.400 poin");
    ada("1.125 poin");
    expect(screen.getAllByText("Kelompokmu · ke-3 dari 6")).toHaveLength(2);
    expect(screen.getAllByText("Menunggu dibuka di panggung")).toHaveLength(3);
    ada("Tahap terakhir · total 4 game ditambah Misi");
  });

  it("P02 Rapor Kelompokku (79355)", async () => {
    await buka("saya/klasemen/rapor", "hari-4");
    ada("Peringkat ke-3 dari 6");
    ada("3.859");
    ada("Selisih 75 poin dari Coban Rondo di peringkat ke-2");
    ada("Guess the Spot, rata-rata kelompok");
    ada("Anggota 10 orang");
    ada("HOD");
    ada("Leader");
    expect(screen.getByRole("link", { name: "Lihat klasemen lengkap" }).getAttribute("href")).toBe("/dev-preview/wam2026-ui/app/saya/klasemen/lengkap");
    expect(document.body.textContent).not.toMatch(teksLarangan);
  });

  it("tautan langsung terkunci dan lengkap", async () => {
    await buka("saya/klasemen/lengkap", "hari-2");
    ada("Kelompok Cangar");
    cleanup();
    await buka("saya/klasemen/terkunci", "sesudah");
    ada("Yang sudah diikuti Paralayang");
  });
});
