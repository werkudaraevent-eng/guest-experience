import { notFound } from "next/navigation";
import { KelompokPreview, type KelompokPreviewScreen } from "@/components/admin/wam-acara/kelompok/KelompokPreview";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { AdminPreviewFrame } from "../Frame";

export const dynamic = "force-dynamic";

const SCREENS: readonly KelompokPreviewScreen[] = ["daftar", "memuat", "kosong", "menunggu", "galat", "berhasil", "ukuran", "koordinator", "cari", "anggota", "pindah", "tukar", "massal", "impor"];

/**
 * Admin WAM 2026 → Kelompok without signing in (404 in production), with invented people. ?layar= daftar (6 kelompok × 10 orang),
 * memuat, kosong, menunggu (system update), galat (a save is refused), berhasil, ukuran, koordinator, cari, anggota,
 * pindah, tukar, massal, impor. Saving works on a copy in the page and is gone on reload.
 */
export default async function DevAdminKelompok({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { layar } = await searchParams;
  const screen = SCREENS.includes(layar as KelompokPreviewScreen) ? layar as KelompokPreviewScreen : "daftar";
  return <AdminPreviewFrame current="kelompok">
    <KelompokPreview screen={screen} crumbs={wamAcaraCrumbs("kelompok")} />
  </AdminPreviewFrame>;
}
