import type { Metadata } from "next";
import { Indeks } from "@/components/wam2026-ui/shell/Indeks";
import { DAFTAR_LAYAR } from "@/components/wam2026-ui/layar/rute";
import { gerbangDummy } from "./gerbang";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

/*
 * Aplikasi WAM 2026 dari desain FigCraft (wam-2026-ui-baru, batch 9ai), klik-tembus dengan data dummy.
 * Sejak 19 Des 2026 (keputusan pemilik) tampil di /wam2026; indeks ini di /wam2026/daftar-layar. Di produksi bergerbang
 * seperti aplikasi asli (gerbang.ts), tidak diindeks mesin pencari. Aplikasi asli (src/app/wam/acara) tetap di repo.
 */
export default async function WamUiIndeksPage() {
  await gerbangDummy(DAFTAR_LAYAR);
  return <Indeks />;
}
