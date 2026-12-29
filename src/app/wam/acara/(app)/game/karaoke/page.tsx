import { KaraokeScreen } from "@/components/main-wam/game/karaoke/KaraokeScreen";
import { ParticipantLiveLink } from "@/components/main-wam/layar/LiveLink";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { liveGames } from "@/lib/server/main-wam/layar";
import { karaokeView } from "@/lib/server/main-wam/karaoke";

export const dynamic = "force-dynamic";
export const metadata = { title: "Werkudara Got Talent: Karaoke Night · WAM", robots: { index: false } };

export default async function KaraokePage() {
  const context = await requireMainWamPage("/wam2026/game/karaoke");
  return <>
    <ParticipantLiveLink game="karaoke" initial={(await liveGames()).includes("karaoke")} />
    <KaraokeScreen initial={await karaokeView(context)} />
  </>;
}
