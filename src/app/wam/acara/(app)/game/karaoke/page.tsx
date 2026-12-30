import { KaraokeScreen } from "@/components/main-wam/game/karaoke/KaraokeScreen";
import { ParticipantLiveLink } from "@/components/main-wam/layar/LiveLink";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { liveGames } from "@/lib/server/main-wam/layar";
import { karaokeView } from "@/lib/server/main-wam/karaoke";
import { GameGuideScreen } from "@/components/main-wam/game/kunci/GameGuideScreen";
import { RecapLink } from "@/components/main-wam/game/rekap/RecapLinks";
import { LockWatch } from "@/components/main-wam/game/kunci/LockWatch";
import { PracticeNote } from "@/components/main-wam/game/kunci/PracticeNote";
import { lockOf } from "@/lib/server/main-wam/kunci";

export const dynamic = "force-dynamic";
export const metadata = { title: "Werkudara Got Talent: Karaoke Night · WAM", robots: { index: false } };

export default async function KaraokePage() {
  const context = await requireMainWamPage("/wam2026/game/karaoke");
  const lock = await lockOf(context.settings, "karaoke", context.viewer);
  if (lock.guide) return <><RecapLink game="karaoke" context={context} /><GameGuideScreen lock={lock} /></>;
  return <>
    <LockWatch game="karaoke" guide={false} />
    <PracticeNote lock={lock} />
    <RecapLink game="karaoke" context={context} />
    <ParticipantLiveLink game="karaoke" initial={(await liveGames()).includes("karaoke")} />
    <KaraokeScreen initial={await karaokeView(context)} />
  </>;
}
