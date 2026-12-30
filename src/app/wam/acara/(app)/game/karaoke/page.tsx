import { KaraokeScreen } from "@/components/main-wam/game/karaoke/KaraokeScreen";
import { ParticipantLiveLink } from "@/components/main-wam/layar/LiveLink";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { liveGames } from "@/lib/server/main-wam/layar";
import { karaokeView } from "@/lib/server/main-wam/karaoke";
import { GameGuideScreen } from "@/components/main-wam/game/kunci/GameGuideScreen";
import { RecapLink } from "@/components/main-wam/game/rekap/RecapLinks";
import { LockWatch } from "@/components/main-wam/game/kunci/LockWatch";
import { lockOf } from "@/lib/server/main-wam/kunci";

export const dynamic = "force-dynamic";
export const metadata = { title: "Werkudara Got Talent: Karaoke Night · WAM", robots: { index: false } };

export default async function KaraokePage() {
  const context = await requireMainWamPage("/wam2026/game/karaoke");
  const lock = await lockOf(context.settings, "karaoke");
  if (lock.guide) return <><RecapLink game="karaoke" /><GameGuideScreen lock={lock} /></>;
  return <>
    <LockWatch game="karaoke" guide={false} />
    <RecapLink game="karaoke" />
    <ParticipantLiveLink game="karaoke" initial={(await liveGames()).includes("karaoke")} />
    <KaraokeScreen initial={await karaokeView(context)} />
  </>;
}
