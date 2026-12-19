import { notFound } from "next/navigation";
import { Indeks } from "@/components/wam2026-ui/shell/Indeks";

export const dynamic = "force-dynamic";

/*
 * Aplikasi WAM 2026 dari desain FigCraft (wam-2026-ui-baru, batch 9ai), klik-tembus dengan data dummy.
 * Tertutup di produksi seperti /dev-preview lain. Aplikasi asli /wam/acara tidak tersentuh.
 */
export default function WamUiIndeksPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return <Indeks />;
}
