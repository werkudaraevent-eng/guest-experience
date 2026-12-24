import { KaraokeControlScreen } from "@/components/main-wam/game/karaoke/KaraokeControlScreen";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { karaokeControlView } from "@/lib/server/main-wam/karaoke";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ruang kontrol Karaoke · WAM", robots: { index: false } };

export default async function KaraokeControlPage() {
  await requireActionPage("kelola", "/wam2026/kelola/game/karaoke");
  return <KaraokeControlScreen initial={await karaokeControlView()} />;
}
