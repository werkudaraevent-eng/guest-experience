"use client";

import { useMemo } from "react";
import type { Crumb } from "@/components/console";
import { sampleKelompok, sampleKelompokPeople, sampleKelompokVariant } from "@/lib/main-wam/admin/sample-kelompok";
import { localApi } from "./api";
import { KelompokAdmin, type KelompokPreviewSheet } from "./KelompokAdmin";

/** The screens the dev preview shows (?layar=...), each with sample people and kelompok; saving works on a copy in the page. */
export const kelompokPreviewScreens = ["daftar", "memuat", "kosong", "menunggu", "galat", "berhasil", "ukuran", "koordinator", "cari", "anggota", "pindah", "tukar", "massal", "impor"] as const;
export type KelompokPreviewScreen = (typeof kelompokPreviewScreens)[number];

const SHEETS: Partial<Record<KelompokPreviewScreen, KelompokPreviewSheet>> = { anggota: "anggota", pindah: "pindah", tukar: "tukar", massal: "massal", impor: "impor" };

export function KelompokPreview({ screen, crumbs }: { screen: KelompokPreviewScreen; crumbs: readonly Crumb[] }) {
  const groups = useMemo(() => {
    if (screen === "kosong") return [];
    if (screen === "ukuran") return sampleKelompokVariant("ukuran");
    if (screen === "koordinator" || screen === "anggota" || screen === "pindah") return sampleKelompokVariant("koordinator");
    return sampleKelompok();
  }, [screen]);
  const api = useMemo(() => localApi(groups, { delayMs: 350, fail: screen === "galat" ? "Server belum dapat menyimpan. Coba lagi." : undefined }), [groups, screen]);
  return <KelompokAdmin key={screen} initial={{ groups, people: sampleKelompokPeople, migrated: screen !== "menunggu", photos: screen === "menunggu" ? null : {} }} crumbs={crumbs} api={api}
    previewSheet={SHEETS[screen]}
    previewRefreshing={screen === "memuat"}
    previewQuery={screen === "cari" ? "tantri" : ""}
    previewError={screen === "galat" ? "Server belum dapat menyimpan. Coba lagi." : undefined}
    previewToast={screen === "berhasil" ? "Oka Contoh dari Kelompok 3 · CARBON ke Kelompok 5 · ASTRA." : undefined} />;
}
