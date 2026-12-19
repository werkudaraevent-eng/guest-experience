"use client";

import type { ReactNode } from "react";
import { HalamanKelola, type TabAdmin } from "../bersama/Kerangka";
import { useMisi } from "./toko";

/*
 * Kerangka semua layar Misi (desain 34): remah WAM / Untuk peserta / Misi, judul, keterangan, tombol Misi baru
 * (hanya di daftar), lalu tab isi. Label tab memuat jumlah dari keadaan: Kelompok (13), Mandiri (6), Tinjauan (5).
 * Keadaan kosong (99701): tab jadi Misi (0) dan Tinjauan (0). Tinjauan tanpa antrean (65183): label "Tinjauan".
 */

export const KET_MISI_KELOMPOK = "Misi foto untuk kelompok. Poin masuk ke kelompok saat foto disetujui.";
export const KET_MISI_MANDIRI = "Misi foto yang dikerjakan sendiri. Poin masuk ke poin pribadi peserta saat foto disetujui.";
export const TEKS_PERSIAPAN =
  "Semua misi berupa foto langsung, dengan syarat dan ketentuan (TNC) per misi. Foto dicek otomatis lalu, bila ragu, masuk tab Tinjauan. Poin masuk hanya saat disetujui. Misi yang sudah punya penyelesaian tidak bisa dihapus, hanya dimatikan.";
export const TEKS_TINJAUAN =
  "Foto yang belum bisa diputuskan pemeriksa otomatis. Periksa syaratnya, lalu setujui (poin masuk ke kelompok) atau tolak dengan alasan (kelompok membacanya dan boleh kirim ulang bila batas kirim masih ada).";

/** Antrean Tinjauan untuk misi mandiri. Desain final 120118 (tab Mandiri) menulis "Tinjauan (3)"; 63949 (tab Kelompok) tetap "Tinjauan (5)". */
export const TINJAUAN_MANDIRI = 3;

export function KerangkaMisi({ keterangan = KET_MISI_KELOMPOK, aksi, kosong, mandiri, children }: { keterangan?: string; aksi?: ReactNode; kosong?: boolean; mandiri?: boolean; children?: ReactNode }) {
  const s = useMisi();
  const nKelompok = s.misi.filter((m) => m.jenis === "kelompok").length;
  const nMandiri = s.misi.filter((m) => m.jenis === "mandiri").length;
  const nTinjau = mandiri ? TINJAUAN_MANDIRI : s.tinjauan.length;
  const tab: TabAdmin[] = kosong
    ? [
        { label: "Misi (0)", pola: "misi" },
        { label: "Tinjauan (0)", pola: "misi/tinjauan" },
      ]
    : [
        { label: `Kelompok (${nKelompok})`, pola: "misi" },
        { label: `Mandiri (${nMandiri})`, pola: "misi/mandiri" },
        { label: nTinjau > 0 ? `Tinjauan (${nTinjau})` : "Tinjauan", pola: "misi/tinjauan" },
      ];
  tab.push({ label: "Semua bukti", pola: "misi/semua-bukti" }, { label: "Peringkat dan poin", pola: "misi/peringkat" }, { label: "Pengaturan", pola: "misi/pengaturan" });
  return (
    <HalamanKelola remah={["WAM", "Untuk peserta", "Misi"]} judul="Misi" keterangan={keterangan} aksi={aksi} tab={tab}>
      {children}
    </HalamanKelola>
  );
}
