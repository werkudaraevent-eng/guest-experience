import { DASAR_ADMIN_RUTE } from "@/components/wam2026-ui/layar/rute";
import { LayarAdmin } from "@/components/wam2026-ui/shell";
import { alamatDummy, gerbangDummy } from "../../gerbang";

export const dynamic = "force-dynamic";

/** Gerbang diulang di sini karena layout tidak diperiksa ulang saat berpindah layar. */
export default async function WamUiAdminPage({ params }: { params: Promise<{ layar?: string[] }> }) {
  await gerbangDummy(alamatDummy(DASAR_ADMIN_RUTE, (await params).layar));
  return <LayarAdmin />;
}
