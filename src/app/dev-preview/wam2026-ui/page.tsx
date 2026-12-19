import type { Metadata } from "next";
import { Indeks } from "@/components/wam2026-ui/shell/Indeks";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

/*
 * Aplikasi WAM 2026 dari desain FigCraft (wam-2026-ui-baru, batch 9ai), klik-tembus dengan data dummy.
 * Terbuka di produksi atas izin pemilik (19 Des 2026), tidak diindeks mesin pencari. Aplikasi asli /wam/acara tidak tersentuh.
 */
export default function WamUiIndeksPage() {
  return <Indeks />;
}
