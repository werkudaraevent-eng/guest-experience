import { notFound } from "next/navigation";
import { WamAcaraHome } from "@/components/admin/wam-acara/WamAcaraHome";
import { mainWamAdminPath } from "@/lib/routes";
import { sampleSettings } from "@/lib/main-wam/sample";
import type { MainWamMode } from "@/lib/main-wam/types";
import { AdminPreviewFrame } from "../Frame";

export const dynamic = "force-dynamic";

/** Admin WAM 2026 → Ringkasan in the real console frame, sample numbers, no sign-in, 404 in production: ?mode=pra|uji|semua, ?tampil=1, ?migrasi=belum. */
export default async function DevAdminRingkasan({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { mode, tampil, migrasi } = await searchParams;
  const settings = sampleSettings({ mode: (["pra", "uji", "semua"].includes(mode ?? "") ? mode : "uji") as MainWamMode });
  const migrated = migrasi !== "belum";
  return <AdminPreviewFrame current="ringkasan">
    <WamAcaraHome settings={settings} testers={3} staff={{ count: migrated ? 6 : 0, migrated }} shown={tampil === "1"} todo={[
      { key: "pic", title: "PIC tiap sesi", href: mainWamAdminPath.rundown, done: false, note: "37 dari 37 sesi belum punya PIC." },
      { key: "spot", title: "Foto spot Guess the Spot", href: mainWamAdminPath.game, done: false, note: "10 dari 10 spot belum berfoto. Game belum bisa dimainkan." },
      { key: "wahana", title: "Foto wahana", href: mainWamAdminPath.game, done: false, note: "14 dari 14 wahana belum berfoto." },
      { key: "kamar", title: "Pembagian kamar", href: mainWamAdminPath.rooms, done: true, note: "Sudah terbit untuk peserta." },
    ]} />
  </AdminPreviewFrame>;
}
