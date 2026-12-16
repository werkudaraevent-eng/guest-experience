import { notFound } from "next/navigation";
import { KelompokPreview, kelompokPreviewScreens, type KelompokPreviewScreen } from "@/components/admin/wam-acara/kelompok/KelompokPreview";
import { wamAcaraCrumbs } from "@/components/admin/wam-acara/sections";
import { AdminPreviewFrame } from "../Frame";

export const dynamic = "force-dynamic";

/**
 * Admin WAM 2026 → Kelompok without signing in (404 in production), with invented people. ?layar= daftar (the 11 kelompok as they are now),
 * memuat, kosong, menunggu (system update), galat (a save is refused), berhasil, ukuran (outside 5 to 7), koordinator, cari, anggota,
 * pindah, tukar, massal, impor. Saving works on a copy in the page and is gone on reload.
 */
export default async function DevAdminKelompok({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { layar } = await searchParams;
  const screen = (kelompokPreviewScreens as readonly string[]).includes(layar ?? "") ? layar as KelompokPreviewScreen : "daftar";
  return <AdminPreviewFrame current="kelompok">
    <KelompokPreview screen={screen} crumbs={wamAcaraCrumbs("kelompok")} />
  </AdminPreviewFrame>;
}
