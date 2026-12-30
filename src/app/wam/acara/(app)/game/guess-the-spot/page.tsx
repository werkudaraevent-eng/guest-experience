import { GtsScreen } from "@/components/main-wam/game/gts/GtsScreen";
import { ParticipantLiveLink } from "@/components/main-wam/layar/LiveLink";
import { requireMainWamPage } from "@/lib/server/main-wam/gate";
import { liveGames } from "@/lib/server/main-wam/layar";
import { loadGts } from "@/lib/server/main-wam/gts";
import { GameGuideScreen } from "@/components/main-wam/game/kunci/GameGuideScreen";
import { RecapLink } from "@/components/main-wam/game/rekap/RecapLinks";
import { LockWatch } from "@/components/main-wam/game/kunci/LockWatch";
import { PracticeNote } from "@/components/main-wam/game/kunci/PracticeNote";
import { lockOf } from "@/lib/server/main-wam/kunci";

export const dynamic = "force-dynamic";
export const metadata = { title: "Games on Board · WAM", robots: { index: false } };

export default async function GtsPage() {
  const context = await requireMainWamPage("/wam2026/game/guess-the-spot");
  const lock = await lockOf(context.settings, "guess-the-spot", context.viewer);
  if (lock.guide) return <><RecapLink game="guess-the-spot" context={context} /><GameGuideScreen lock={lock} /></>;
  return <>
    <LockWatch game="guess-the-spot" guide={false} />
    <PracticeNote lock={lock} />
    <RecapLink game="guess-the-spot" context={context} />
    <ParticipantLiveLink game="guess-the-spot" initial={(await liveGames()).includes("guess-the-spot")} />
    <GtsScreen initial={await loadGts(context)} />
  </>;
}
