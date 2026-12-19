import { DASAR_APP } from "@/components/wam2026-ui/layar/rute";
import { LayarApp } from "@/components/wam2026-ui/shell";
import { alamatDummy, gerbangDummy } from "../../gerbang";

export const dynamic = "force-dynamic";

/**
 * Semua layar HP lewat satu rute; layar dipilih dari registri area (components/wam2026-ui/layar).
 * Gerbang diulang di sini karena layout tidak diperiksa ulang saat berpindah layar.
 */
export default async function WamUiAppPage({ params }: { params: Promise<{ layar?: string[] }> }) {
  await gerbangDummy(alamatDummy(DASAR_APP, (await params).layar));
  return <LayarApp />;
}
