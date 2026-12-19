import { describe, it, expect } from "vitest";
import {
  ANTREAN_PERSETUJUAN, MISI_KELOMPOK, MISI_MANDIRI, PAPAN_MISI, RINCIAN_POIN_PARALAYANG, SEMUA_MISI,
  STATUS_MISI_COBAN_RONDO, STATUS_MISI_MANDIRI_RANI, STATUS_MISI_PARALAYANG, ATURAN_MAIN,
  type StatusMisi, type StatusMisiKelompok,
} from "./misi";
import { KELOMPOKKU_RANI, PROFIL_TEMAN_SEKAMAR, RANI_ANGKA, RANI_KAMAR, RANI_PROFIL, RANI_WRAPPED } from "./rani";
import { KONTAK, MENU_SAYA, NOTIFIKASI, PENGATURAN, PROFIL_BOD } from "./saya";
import * as misi from "./misi";
import * as rani from "./rani";
import * as saya from "./saya";
import { SEMUA_ORANG, anggotaKelompok, cariOrang } from "./orang";

const poinMisi = (id: string) => SEMUA_MISI.find((m) => m.id === id)!.poin;
const jumlah = (daftar: StatusMisiKelompok[], status: StatusMisi[]) =>
  daftar.filter((s) => status.includes(s.status)).reduce((t, s) => t + poinMisi(s.misi), 0);
const BELUM: StatusMisi[] = ["belum", "terkunci", "ditolak"];

describe("misi", () => {
  it("13 misi kelompok dan 6 misi mandiri, id unik", () => {
    expect(MISI_KELOMPOK).toHaveLength(13);
    expect(MISI_MANDIRI).toHaveLength(6);
    expect(new Set(SEMUA_MISI.map((m) => m.id)).size).toBe(19);
    expect(PAPAN_MISI.poinTersedia).toBe(MISI_KELOMPOK.reduce((t, m) => t + m.poin, 0));
  });

  it("status Paralayang mencakup 13 misi sekali, angkanya cocok dengan desain", () => {
    expect(STATUS_MISI_PARALAYANG.map((s) => s.misi).sort()).toEqual(MISI_KELOMPOK.map((m) => m.id).sort());
    const berhasil = STATUS_MISI_PARALAYANG.filter((s) => s.status === "berhasil");
    expect(berhasil).toHaveLength(RANI_ANGKA.misiKelompokSelesai);
    expect(jumlah(STATUS_MISI_PARALAYANG, ["berhasil"])).toBe(320);
    expect(RANI_ANGKA.poinKelompok).toBe(320);
    expect(RINCIAN_POIN_PARALAYANG.total).toBe(RINCIAN_POIN_PARALAYANG.misiKelompok + RINCIAN_POIN_PARALAYANG.tambahanPanitia);
    expect(jumlah(STATUS_MISI_PARALAYANG, BELUM)).toBe(400); // "+400 poin masih tersedia"
    expect(STATUS_MISI_PARALAYANG.filter((s) => BELUM.includes(s.status))).toHaveLength(7);
    expect(jumlah(STATUS_MISI_PARALAYANG, ["menunggu"])).toBe(80); // "+80 poin sedang dicek"
    expect(PAPAN_MISI.baris.find((b) => b.kelompok === "paralayang")!.misiSelesai).toBe(4);
  });

  it("kontribusi Rani: 2 dari 4 misi berhasil dikirim Rani", () => {
    const dariRani = STATUS_MISI_PARALAYANG.filter((s) => s.status === "berhasil" && s.dikirimOleh === "rani").map((s) => s.misi);
    expect(dariRani).toEqual(RANI_ANGKA.kontribusi.misi);
    expect(dariRani).toHaveLength(RANI_ANGKA.kontribusi.misiDikirim);
  });

  it("misi mandiri Rani: +90 berhasil, +240 tersedia", () => {
    expect(STATUS_MISI_MANDIRI_RANI.map((s) => s.misi).sort()).toEqual(MISI_MANDIRI.map((m) => m.id).sort());
    expect(jumlah(STATUS_MISI_MANDIRI_RANI, ["berhasil"])).toBe(RANI_ANGKA.poinMisiMandiri);
    expect(STATUS_MISI_MANDIRI_RANI.filter((s) => s.status === "berhasil")).toHaveLength(RANI_ANGKA.misiMandiriSelesai);
    expect(jumlah(STATUS_MISI_MANDIRI_RANI, BELUM)).toBe(240);
  });

  it("Coban Rondo: 430 dari misi + 30 tambahan = 460, 6 dari 13", () => {
    const baris = PAPAN_MISI.baris.find((b) => b.kelompok === "coban-rondo")!;
    expect(STATUS_MISI_COBAN_RONDO).toHaveLength(13);
    expect(jumlah(STATUS_MISI_COBAN_RONDO, ["berhasil"]) + baris.tambahan).toBe(baris.poin);
    expect(STATUS_MISI_COBAN_RONDO.filter((s) => s.status === "berhasil")).toHaveLength(baris.misiSelesai);
  });

  it("antrean persetujuan: 5 kiriman dari 4 kelompok, pengirim anggota kelompoknya", () => {
    expect(ANTREAN_PERSETUJUAN).toHaveLength(5);
    expect(new Set(ANTREAN_PERSETUJUAN.map((a) => a.kelompok)).size).toBe(4);
    for (const a of ANTREAN_PERSETUJUAN) expect(cariOrang(a.dikirimOleh).kelompok).toBe(a.kelompok);
    expect(ATURAN_MAIN.bagian.map((b) => b.butir.length)).toEqual([4, 4, 3]);
  });
});

describe("rani dan saya", () => {
  it("rincian jejak karbon 100 persen", () => {
    expect(RANI_ANGKA.jejakKarbon.rincian.reduce((t, r) => t + r.persen, 0)).toBe(100);
    expect(RANI_WRAPPED.poinKelompok).toBe(RANI_ANGKA.poinKelompok);
  });

  it("notifikasi tidak kosong, 4 belum dibaca, id unik", () => {
    expect(NOTIFIKASI.length).toBeGreaterThan(0);
    expect(NOTIFIKASI.filter((n) => !n.dibaca)).toHaveLength(4);
    expect(new Set(NOTIFIKASI.map((n) => n.id)).size).toBe(NOTIFIKASI.length);
  });

  it("menu Saya per peran", () => {
    const label = (p: keyof typeof MENU_SAYA) => MENU_SAYA[p].flatMap((b) => b.baris.map((r) => r.label));
    expect(label("peserta")).toEqual(["Kamar", "Perjalanan", "Panduan", "Peta sekitar hotel", "Kondisi Batu", "Klasemen WAM", "Notifikasi", "Bantuan", "Keluar"]);
    expect(label("panitia")).toContain("Alat panitia");
    expect(label("bod")).toContain("Data BOD");
    expect(PENGATURAN.flatMap((b) => b.baris).filter((r) => r.jenis === "switch")).toHaveLength(7);
  });

  it("semua id orang ada di orang.ts", () => {
    const ids = new Set(SEMUA_ORANG.map((o) => o.id));
    const dipakai = [
      ...STATUS_MISI_PARALAYANG, ...STATUS_MISI_COBAN_RONDO, ...STATUS_MISI_MANDIRI_RANI,
    ].flatMap((s) => (s.dikirimOleh ? [s.dikirimOleh] : []));
    dipakai.push(
      ...ANTREAN_PERSETUJUAN.map((a) => a.dikirimOleh), RANI_PROFIL.orang, RANI_PROFIL.temanSekamar, ...RANI_KAMAR.penghuni,
      PROFIL_TEMAN_SEKAMAR.orang, KONTAK.koordinator.orang, KONTAK.bantuanKamar.orang, KONTAK.bantuanUmum.orang, PROFIL_BOD.orang,
    );
    for (const id of dipakai) expect(ids.has(id), id).toBe(true);
    expect(cariOrang("rani").kamar).toBe(RANI_KAMAR.nomor);
    expect(anggotaKelompok(KELOMPOKKU_RANI.kelompok)).toHaveLength(10);
  });

  it("teks tanpa em dash, en dash, tanda seru, elipsis, emoji", () => {
    const teks = JSON.stringify([misi, rani, saya]);
    expect(teks).not.toMatch(/[\u2014\u2013!\u2026]|\.\.\./);
    expect(teks).not.toMatch(/\p{Extended_Pictographic}/u);
  });
});
