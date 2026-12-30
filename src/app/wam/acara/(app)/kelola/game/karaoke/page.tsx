import { KaraokeControlScreen } from "@/components/main-wam/game/karaoke/KaraokeControlScreen";
import { RecapControlLink } from "@/components/main-wam/game/rekap/RecapLinks";
import { PanitiaTvLink } from "@/components/main-wam/layar/PanitiaTvLink";
import { practising } from "@/lib/main-wam/latihan";
import { requireActionPage } from "@/lib/server/main-wam/gate";
import { karaokeControlView } from "@/lib/server/main-wam/karaoke";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ruang kontrol Karaoke · WAM", robots: { index: false } };

export default async function KaraokeControlPage() {
  const { settings } = await requireActionPage("lapangan", "/wam2026/kelola/game/karaoke");
  return <><PanitiaTvLink game="karaoke" /><RecapControlLink game="karaoke" /><KaraokeControlScreen initial={await karaokeControlView({ testing: settings.mode === "uji" || practising(settings, "karaoke") })} /></>;
}
