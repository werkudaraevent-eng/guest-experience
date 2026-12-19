import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SESI } from "./agenda";
import {
  AWARD_NIGHT_PESERTA, FINALISASI_AWARD_NIGHT, JUARA_PER_GAME, JUMLAH_ANGGOTA_KELOMPOK, KIRIM_WLM, KLASEMEN_FINAL,
  KOMPONEN_KLASEMEN, LAYAR_REVEAL_KARAOKE, POIN_PERINGKAT_WLM, RAPOR_PARALAYANG, RINCIAN_WLM_RANI, TAHAP_AWARD_NIGHT,
} from "./klasemen";
import { KELOMPOK, SEMUA_ORANG, anggotaKelompok } from "./orang";
import * as PERAN from "./peran";
import * as WRAPPED from "./wrapped";
import { BATANG_HARI_RAMAI, KARTU_BAGIKAN, KOTAK_HADIR_RANI, WRAPPED_RANI } from "./wrapped";

const komponen = KOMPONEN_KLASEMEN.map((k) => k.id);
const fmt = (n: number) => n.toLocaleString("id-ID");
const baris = (id: string) => KLASEMEN_FINAL.find((b) => b.kelompok === id)!;
const peringkatDi = (k: (typeof komponen)[number], id: string) =>
  [...KLASEMEN_FINAL].sort((a, b) => b.skor[k] - a.skor[k]).findIndex((b) => b.kelompok === id) + 1;

/** Kumpulkan semua string dan nilai kunci tertentu dari objek bersarang. */
function jelajah(nilai: unknown, cb: (kunci: string, v: unknown) => void, kunci = "") {
  if (Array.isArray(nilai)) nilai.forEach((v) => jelajah(v, cb, kunci));
  else if (nilai && typeof nilai === "object") Object.entries(nilai).forEach(([k, v]) => jelajah(v, cb, k));
  else cb(kunci, nilai);
}

describe("klasemen", () => {
  it("6 kelompok, masing-masing sekali, sama dengan orang.ts", () => {
    expect(KLASEMEN_FINAL.map((b) => b.kelompok).sort()).toEqual(KELOMPOK.map((k) => k.id).sort());
  });

  it("urutan game: 1 Guess the Spot, 2 Night Bingo, 3 Karaoke, 4 Wahana", () => {
    expect(KOMPONEN_KLASEMEN.filter((k) => k.nomorGame).map((k) => [k.nomorGame, k.id])).toEqual([[1, "spot"], [2, "bingo"], [3, "karaoke"], [4, "wahana"]]);
    expect(TAHAP_AWARD_NIGHT.slice(0, 4).map((t) => t.komponen)).toEqual(["spot", "bingo", "karaoke", "wahana"]);
    expect(RAPOR_PARALAYANG.rincian.map((r) => r.komponen)).toEqual(["spot", "bingo", "karaoke", "wahana", "misi"]);
  });

  it("total = Spot + Bingo + Karaoke + Wahana + Misi", () => {
    for (const b of KLASEMEN_FINAL) expect(komponen.reduce((s, k) => s + b.skor[k], 0)).toBe(b.total);
  });

  it("peringkat 1 sampai 6 urut menurut total", () => {
    KLASEMEN_FINAL.forEach((b, i) => expect(b.peringkat).toBe(i + 1));
    for (let i = 1; i < KLASEMEN_FINAL.length; i++) expect(KLASEMEN_FINAL[i - 1].total).toBeGreaterThan(KLASEMEN_FINAL[i].total);
    expect(KLASEMEN_FINAL.map((b) => fmt(b.total))).toEqual(["4.170", "3.934", "3.859", "3.480", "3.410", "3.324"]);
  });

  it("juara per game = skor tertinggi tiap komponen", () => {
    for (const j of JUARA_PER_GAME) {
      expect(peringkatDi(j.komponen, j.kelompok)).toBe(1);
      expect(baris(j.kelompok).skor[j.komponen]).toBe(j.poin);
    }
    for (const t of TAHAP_AWARD_NIGHT.filter((t) => t.komponen)) expect(JUARA_PER_GAME.some((j) => j.komponen === t.komponen)).toBe(true);
    expect(TAHAP_AWARD_NIGHT).toHaveLength(5);
  });

  it("podium Karaoke dan tampilan Award Night cocok dengan skor", () => {
    LAYAR_REVEAL_KARAOKE.podium.forEach((p) => {
      expect(peringkatDi("karaoke", p.kelompok)).toBe(p.peringkat);
      expect(baris(p.kelompok).skor.karaoke).toBe(p.poin);
    });
    expect(AWARD_NIGHT_PESERTA.dibuka[0].kelompokmu.poin).toBe(baris("paralayang").skor.spot);
    expect(AWARD_NIGHT_PESERTA.dibuka[1].kelompokmu.poin).toBe(baris("paralayang").skor.bingo);
    expect(AWARD_NIGHT_PESERTA.dibuka[1].juara.poin).toBe(baris(AWARD_NIGHT_PESERTA.dibuka[1].juara.kelompok).skor.bingo);
  });

  it("rapor Paralayang sama dengan klasemen, peringkat per game benar", () => {
    const p = baris("paralayang");
    expect(RAPOR_PARALAYANG.total).toBe(p.total);
    expect(RAPOR_PARALAYANG.peringkat).toBe(p.peringkat);
    for (const r of RAPOR_PARALAYANG.rincian) {
      expect(r.poin).toBe(p.skor[r.komponen]);
      expect(r.peringkat).toBe(peringkatDi(r.komponen, "paralayang"));
    }
    expect(baris("coban-rondo").total - p.total).toBe(75);
    expect(RAPOR_PARALAYANG.selisih).toContain("75");
    expect([...RAPOR_PARALAYANG.anggota].sort()).toEqual(anggotaKelompok("paralayang").map((o) => o.id).sort());
  });

  it("finalisasi: jumlah butir siap sesuai teks", () => {
    expect(FINALISASI_AWARD_NIGHT.antrean.butir.filter((b) => b.siap)).toHaveLength(3);
    expect(FINALISASI_AWARD_NIGHT.siap.butir.filter((b) => b.siap)).toHaveLength(5);
  });
});

describe("poin WLM", () => {
  it("bonus = (misi kelompok + poin peringkat) dibagi 10, dibulatkan ke atas; total = pribadi + bonus", () => {
    for (const r of KIRIM_WLM.baris) {
      const b = baris(r.kelompok);
      expect(r.bonus).toBe(Math.ceil((b.skor.misi + POIN_PERINGKAT_WLM[b.peringkat - 1]) / JUMLAH_ANGGOTA_KELOMPOK));
      expect(r.pribadi + r.bonus).toBe(r.total);
    }
  });

  it("rincian Rani berjumlah 1.672", () => {
    const pribadi = RINCIAN_WLM_RANI.pribadi.reduce((s, x) => s + x.poin, 0);
    const bonus = RINCIAN_WLM_RANI.bonus.reduce((s, x) => s + x.poin, 0);
    expect(pribadi).toBe(RINCIAN_WLM_RANI.totalPribadi);
    expect(bonus).toBe(RINCIAN_WLM_RANI.totalBonus);
    expect(pribadi + Math.ceil(bonus / JUMLAH_ANGGOTA_KELOMPOK)).toBe(1672);
    expect(KIRIM_WLM.baris.find((r) => r.orang === "rani")!.total).toBe(1672);
  });
});

describe("wrapped", () => {
  it("memuat +1.672 poin WLM dan angka klasemen Paralayang", () => {
    const kartu = WRAPPED_RANI.find((k) => k.jenis === "klasemen")!;
    expect(kartu.teks).toContain("+1.672 poin WLM");
    expect(kartu.angka).toBe(fmt(baris("paralayang").total));
    expect(KARTU_BAGIKAN.angka[2].nilai).toBe("3.859");
  });

  it("urutan kartu 01 sampai 11 dan id unik", () => {
    expect(WRAPPED_RANI.map((k) => k.jenis)).toEqual([
      "pembuka", "foto", "kehadiran", "hari-ramai", "momen", "misi", "jejak-karbon", "game-kelompok", "klasemen", "award-night", "salam-bod", "penutup",
    ]);
    expect(new Set(WRAPPED_RANI.map((k) => k.id)).size).toBe(WRAPPED_RANI.length);
  });

  it("kehadiran 14 dari 16, hari ramai Rabu 21", () => {
    expect(KOTAK_HADIR_RANI).toHaveLength(16);
    expect(KOTAK_HADIR_RANI.filter(Boolean)).toHaveLength(14);
    expect(Math.max(...BATANG_HARI_RAMAI.map((b) => b.nilai))).toBe(21);
  });

  it("game kelompok sama dengan klasemen", () => {
    const g = WRAPPED_RANI.find((k) => k.jenis === "game-kelompok")!;
    const p = baris("paralayang");
    expect(g.baris!.map((b) => b.isi)).toEqual([p.skor.spot, p.skor.karaoke, p.skor.bingo, p.skor.wahana].map(fmt));
  });

  it("semua foto ada di folder public", () => {
    const foto = WRAPPED_RANI.flatMap((k) => k.foto ?? []);
    expect(foto.length).toBeGreaterThan(0);
    for (const url of foto) expect(existsSync(fileURLToPath(new URL(`../../../../public${url}`, import.meta.url))), url).toBe(true);
  });
});

describe("rujukan", () => {
  const idOrang = new Set(SEMUA_ORANG.map((o) => o.id));
  const idSesi = new Set(SESI.map((s) => s.id));
  const idKelompok = new Set<string>(KELOMPOK.map((k) => k.id));
  const sumber = { klasemen: { KLASEMEN_FINAL, KIRIM_WLM, RINCIAN_WLM_RANI, RAPOR_PARALAYANG, FINALISASI_AWARD_NIGHT }, PERAN, WRAPPED };

  it("id orang, sesi, dan kelompok ada", () => {
    jelajah(sumber, (k, v) => {
      if (typeof v !== "string") return;
      if (k === "orang" || k === "pengirim") expect(idOrang.has(v), v).toBe(true);
      if (k === "sesi") expect(idSesi.has(v), v).toBe(true);
      if (k === "kelompok") expect(idKelompok.has(v), v).toBe(true);
    });
    const daftar = [...RAPOR_PARALAYANG.anggota, ...PERAN.ABSEN_SESI_PANITIA.belumHadir, ...FINALISASI_AWARD_NIGHT.antrean.belumSinkron,
      ...PERAN.KEHADIRAN_PER_SESI_BOD.sesi.flatMap((s) => s.belumTercatat), ...Object.keys(PERAN.MBTI_PARALAYANG), PERAN.BERANDA_INTERN.koordinator.orang];
    for (const id of daftar) expect(idOrang.has(id), id).toBe(true);
  });

  it("angka BOD konsisten", () => {
    expect(Object.values(PERAN.MBTI_BOD.sebaran).reduce((a, b) => a + b, 0)).toBe(60);
    expect(PERAN.PERINGKAT_MISI_ADMIN.peringkat.every((r) => baris(r.kelompok).skor.misi === r.poin)).toBe(true);
    for (const f of PERAN.FOTOGRAFER_ADMIN) expect(f.album.reduce((s, a) => s + a.jumlah, 0)).toBe(f.foto);
    expect(PERAN.TUGAS_INTERN.filter((t) => t.selesai)).toHaveLength(2);
    expect(PERAN.HUB_PANITIA.menu).toHaveLength(7);
  });

  it("teks tanpa em dash, en dash, tanda seru, elipsis, emoji", () => {
    jelajah(sumber, (_k, v) => {
      if (typeof v === "string") expect(/[\u2014\u2013!\u2026]|\.\.\.|\p{Extended_Pictographic}/u.test(v), v).toBe(false);
    });
  });
});
